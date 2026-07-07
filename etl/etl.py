"""
ETL Pipeline — Swipe Equity Dashboard
=====================================
Extract  : raw_tinder_export.csv (SwipeStats-style anonymised export)
Transform: clean fields, derive age, bucket into age bands, compute
           match_rate and a "likes received" proxy per user
Load     : PostgreSQL (dim_user, dim_age_band, fact_user_activity)

Idempotent: re-running truncates and reloads target tables, so the
pipeline can be run repeatedly without creating duplicates.

Usage:
    python etl.py --csv raw_tinder_export.csv --db-url $DATABASE_URL

Logging goes to etl.log and stdout.
"""
import argparse
import logging
import sys
from datetime import datetime

import numpy as np
import pandas as pd
from sqlalchemy import create_engine, text

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.FileHandler("etl.log"), logging.StreamHandler(sys.stdout)],
)
log = logging.getLogger("etl")

AGE_BANDS = [
    ("18-24", 18, 24, 1),
    ("25-34", 25, 34, 2),
    ("35-44", 35, 44, 3),
    ("45-54", 45, 54, 4),
    ("55+",   55, 120, 5),
]


def extract(csv_path: str) -> pd.DataFrame:
    log.info("EXTRACT: reading %s", csv_path)
    df = pd.read_csv(csv_path)
    log.info("EXTRACT: %d rows, %d columns", *df.shape)
    return df


def bucket_age(age):
    if pd.isna(age):
        return None
    for label, lo, hi, _ in AGE_BANDS:
        if lo <= age <= hi:
            return label
    return None


def transform(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    log.info("TRANSFORM: cleaning and deriving fields")
    df = df.copy()

    # --- gender: keep only M/F, drop anything else (data quality gate) ---
    before = len(df)
    df = df[df["gender"].isin(["M", "F"])]
    log.info("TRANSFORM: dropped %d rows with invalid gender", before - len(df))

    # --- age: prefer supplied user_age, fall back to birthDate/createDate,
    #     and clip clearly invalid values (source has outliers e.g. age 0, 137) ---
    df["birthDate"] = pd.to_datetime(df["birthDate"], errors="coerce")
    df["createDate"] = pd.to_datetime(df["createDate"], errors="coerce")
    derived_age = (df["createDate"] - df["birthDate"]).dt.days / 365.25
    age = df["user_age"].where(df["user_age"].between(13, 90), derived_age)
    df["clean_age"] = age.round().where(age.between(13, 90))

    df["age_band"] = df["clean_age"].apply(bucket_age)

    # --- numeric hygiene: negative/NaN counters -> 0 ---
    count_cols = [
        "swipe_likes", "swipe_passes", "no_of_matches", "no_of_msgs_sent",
        "no_of_msgs_received", "nrOfConversations", "nrOfOneMessageConversations",
        "nrOfGhostingsAfterInitialMessage", "sum_app_opens", "no_of_days",
    ]
    for c in count_cols:
        df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0).clip(lower=0)

    # --- match rate per user (guard against div/0) ---
    df["match_rate"] = np.where(
        df["swipe_likes"] > 0, df["no_of_matches"] / df["swipe_likes"], np.nan
    )

    # --- likes-received proxy -------------------------------------------------
    # LIMITATION (documented, see docs/etl_notes.md): the export is aggregated
    # per-user and does not contain the receiving side of each swipe event, so
    # a true "likes received" count cannot be reconstructed. no_of_matches is
    # used as the proxy for attention received, because a match can only occur
    # once someone else has already liked this profile — it is a reciprocated,
    # verifiable lower bound on attention received, whereas raw likes-received
    # is unobservable in this dataset. This is called out explicitly in the
    # dashboard's narrative panel and UX justification doc, not hidden.
    df["likes_received_proxy"] = df["no_of_matches"]

    # --- geography / categorical cleanup ---
    df["country"] = df["country"].fillna("unknown").replace("", "unknown")
    df["cityName"] = df["cityName"].fillna("unknown").replace("", "unknown")
    df["instagram"] = df["instagram"].astype(bool)
    df["spotify"] = df["spotify"].astype(bool)

    dim_user = df[[
        "_id", "gender", "interestedIn", "clean_age", "age_band", "country",
        "cityName", "education", "instagram", "spotify", "createDate",
    ]].rename(columns={
        "_id": "user_id", "interestedIn": "interested_in", "clean_age": "user_age",
        "cityName": "city_name", "instagram": "has_instagram", "spotify": "has_spotify",
        "createDate": "create_date",
    })

    fact = df[[
        "_id", "swipe_likes", "swipe_passes", "no_of_matches", "no_of_msgs_sent",
        "no_of_msgs_received", "nrOfConversations", "nrOfOneMessageConversations",
        "nrOfGhostingsAfterInitialMessage", "sum_app_opens", "no_of_days",
        "match_rate", "likes_received_proxy",
    ]].rename(columns={
        "_id": "user_id", "nrOfConversations": "nr_of_conversations",
        "nrOfOneMessageConversations": "nr_of_one_msg_conversations",
        "nrOfGhostingsAfterInitialMessage": "nr_of_ghostings",
    })

    log.info("TRANSFORM: dim_user=%s fact_user_activity=%s", dim_user.shape, fact.shape)
    return dim_user, fact


def load(dim_user: pd.DataFrame, fact: pd.DataFrame, db_url: str) -> None:
    log.info("LOAD: connecting to %s", db_url.split("@")[-1])
    engine = create_engine(db_url)

    with engine.begin() as conn:
        with open("schema.sql") as f:
            conn.execute(text(f.read()))

        band_rows = [
            {"label": l, "lo": lo, "hi": hi, "so": so} for l, lo, hi, so in AGE_BANDS
        ]
        conn.execute(
            text("""INSERT INTO dim_age_band (age_band_label, min_age, max_age, sort_order)
                    VALUES (:label, :lo, :hi, :so)
                    ON CONFLICT (age_band_label) DO NOTHING"""),
            band_rows,
        )
        band_map = dict(conn.execute(text(
            "SELECT age_band_label, age_band_id FROM dim_age_band"
        )).fetchall())

    dim_user = dim_user.copy()
    dim_user["age_band_id"] = dim_user["age_band"].map(band_map)
    dim_user = dim_user.drop(columns=["age_band"])

    with engine.begin() as conn:
        dim_user.to_sql("dim_user", conn, if_exists="append", index=False)
        fact.to_sql("fact_user_activity", conn, if_exists="append", index=False)

    log.info("LOAD: complete — %d users, %d fact rows", len(dim_user), len(fact))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", default="raw_tinder_export.csv")
    parser.add_argument("--db-url", default="postgresql://swipe:swipe@localhost:5432/swipe_equity")
    args = parser.parse_args()

    start = datetime.now()
    log.info("=== ETL RUN START %s ===", start.isoformat())
    raw = extract(args.csv)
    dim_user, fact = transform(raw)
    load(dim_user, fact, args.db_url)
    log.info("=== ETL RUN COMPLETE in %.2fs ===", (datetime.now() - start).total_seconds())


if __name__ == "__main__":
    main()
