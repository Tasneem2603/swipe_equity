from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional
from .db import run_query

app = FastAPI(title="Swipe Equity Dashboard API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten in production
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_FILTER = """
    f.swipe_likes > 0
    AND (:date_from IS NULL OR u.create_date >= :date_from)
    AND (:date_to   IS NULL OR u.create_date <= :date_to)
    AND (:country   IS NULL OR u.country = :country)
    AND (:category  IS NULL OR u.gender = :category)
    AND (:search    IS NULL OR u.city_name ILIKE :search_like OR u.country ILIKE :search_like)
"""


def _filters(date_from, date_to, country, search, category=None):
    return {
        "date_from": date_from,
        "date_to": date_to,
        "country": country,
        "category": category if category and category != "all" else None,
        "search": search,
        "search_like": f"%{search}%" if search else None,
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/kpis/summary")
def kpi_summary(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """KPI 1 + 3: match rate by gender, and the gender gap (single numbers)."""
    sql = f"""
        SELECT u.gender,
               COUNT(*) AS n_users,
               SUM(f.swipe_likes) AS total_likes_sent,
               SUM(f.no_of_matches) AS total_matches,
               ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
        FROM fact_user_activity f
        JOIN dim_user u ON u.user_id = f.user_id
        WHERE {BASE_FILTER}
        GROUP BY u.gender
    """
    rows = run_query(sql, _filters(date_from, date_to, country, search, category))
    by_gender = {r["gender"]: r for r in rows}
    women = by_gender.get("F", {}).get("match_rate_pct") or 0
    men = by_gender.get("M", {}).get("match_rate_pct") or 0
    return {
        "by_gender": rows,
        "gender_gap_pct_points": round(women - men, 2),
    }


@app.get("/api/kpis/concentration")
def kpi_concentration(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """KPI 2: share of attention (proxy: matches) going to top 10% of male profiles."""
    sql = f"""
        WITH scoped AS (
            SELECT f.user_id, f.likes_received_proxy
            FROM fact_user_activity f
            JOIN dim_user u ON u.user_id = f.user_id
            WHERE u.gender = 'M' AND f.likes_received_proxy IS NOT NULL
              AND {BASE_FILTER}
        ),
        ranked AS (
            SELECT *, NTILE(10) OVER (ORDER BY likes_received_proxy DESC) AS decile
            FROM scoped
        )
        SELECT
            ROUND(SUM(likes_received_proxy) FILTER (WHERE decile = 1)::numeric
                / NULLIF(SUM(likes_received_proxy), 0) * 100, 2) AS top10pct_share_pct,
            SUM(likes_received_proxy) AS total_attention_male,
            COUNT(*) AS n_male_profiles
        FROM ranked
    """
    rows = run_query(sql, _filters(date_from, date_to, country, search, category))
    return rows[0] if rows else {}


@app.get("/api/kpis/agegender")
def kpi_agegender(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """KPI 4: gender gap broken down by age band (drill-down level 1)."""
    sql = f"""
        SELECT b.age_band_label, b.sort_order, u.gender,
               COUNT(*) AS n_users,
               SUM(f.swipe_likes) AS total_likes_sent,
               SUM(f.no_of_matches) AS total_matches,
               ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
        FROM fact_user_activity f
        JOIN dim_user u ON u.user_id = f.user_id
        JOIN dim_age_band b ON b.age_band_id = u.age_band_id
        WHERE {BASE_FILTER}
        GROUP BY b.age_band_label, b.sort_order, u.gender
        ORDER BY b.sort_order
    """
    rows = run_query(sql, _filters(date_from, date_to, country, search, category))

    bands = {}
    for r in rows:
        band = r["age_band_label"]
        bands.setdefault(band, {"age_band": band, "sort_order": r["sort_order"]})
        bands[band][r["gender"]] = r["match_rate_pct"]
        bands[band][f"n_{r['gender']}"] = r["n_users"]

    result = list(bands.values())
    for b in result:
        m, f = b.get("M"), b.get("F")
        b["gap_pct_points"] = round((f or 0) - (m or 0), 2) if (m is not None and f is not None) else None

    result.sort(key=lambda x: x["sort_order"])
    return result


@app.get("/api/kpis/agegender/country")
def kpi_agegender_country(
    age_band: str = Query(...),
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """Drill-down level 2: age band -> country breakdown."""
    sql = f"""
        SELECT u.country, u.gender,
               COUNT(*) AS n_users,
               SUM(f.swipe_likes) AS total_likes_sent,
               SUM(f.no_of_matches) AS total_matches,
               ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
        FROM fact_user_activity f
        JOIN dim_user u ON u.user_id = f.user_id
        JOIN dim_age_band b ON b.age_band_id = u.age_band_id
        WHERE b.age_band_label = :age_band
          AND u.country <> 'unknown'
          AND {BASE_FILTER}
        GROUP BY u.country, u.gender
        HAVING COUNT(*) >= 3
        ORDER BY match_rate_pct DESC
    """
    params = _filters(date_from, date_to, country, search, category)
    params["age_band"] = age_band
    return run_query(sql, params)


@app.get("/api/kpis/anomaly")
def kpi_anomaly(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """KPI 5: auto-surface the age-band/gender combo with the widest gap."""
    bands = kpi_agegender(date_from, date_to, country, category, search)
    candidates = [b for b in bands if b["gap_pct_points"] is not None]
    if not candidates:
        return {"flagged": None}
    worst = max(candidates, key=lambda b: abs(b["gap_pct_points"]))
    return {
        "flagged_age_band": worst["age_band"],
        "gap_pct_points": worst["gap_pct_points"],
        "message": f"The {worst['age_band']} age band shows the widest gender gap "
                   f"at {worst['gap_pct_points']} percentage points.",
    }


@app.get("/api/kpis/concentration/deciles")
def kpi_concentration_deciles(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """Extra chart: share of male attention held by each decile of profiles (1 = most matched)."""
    sql = f"""
        WITH scoped AS (
            SELECT f.user_id, f.likes_received_proxy
            FROM fact_user_activity f
            JOIN dim_user u ON u.user_id = f.user_id
            WHERE u.gender = 'M' AND f.likes_received_proxy IS NOT NULL
              AND {BASE_FILTER}
        ),
        ranked AS (
            SELECT *, NTILE(10) OVER (ORDER BY likes_received_proxy DESC) AS decile
            FROM scoped
        ),
        totals AS (SELECT SUM(likes_received_proxy) AS grand_total FROM ranked)
        SELECT decile,
               SUM(likes_received_proxy) AS attention,
               ROUND(SUM(likes_received_proxy)::numeric / NULLIF((SELECT grand_total FROM totals), 0) * 100, 2) AS share_pct
        FROM ranked
        GROUP BY decile
        ORDER BY decile
    """
    return run_query(sql, _filters(date_from, date_to, country, search, category))


@app.get("/api/kpis/trend")
def kpi_trend(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """Extra chart: yearly signups and match rate over time, split by gender."""
    sql = f"""
        SELECT EXTRACT(YEAR FROM u.create_date)::int AS year,
               u.gender,
               COUNT(*) AS n_users,
               ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
        FROM fact_user_activity f
        JOIN dim_user u ON u.user_id = f.user_id
        WHERE u.create_date IS NOT NULL AND {BASE_FILTER}
        GROUP BY 1, u.gender
        ORDER BY 1
    """
    rows = run_query(sql, _filters(date_from, date_to, country, search, category))
    years = {}
    for r in rows:
        y = years.setdefault(r["year"], {"year": r["year"]})
        y[r["gender"]] = r["match_rate_pct"]
        y[f"n_{r['gender']}"] = r["n_users"]
    return sorted(years.values(), key=lambda x: x["year"])


@app.get("/api/kpis/top_countries")
def kpi_top_countries(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """Extra chart: overall match rate for the countries with the most users."""
    sql = f"""
        SELECT u.country,
               COUNT(*) AS n_users,
               ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
        FROM fact_user_activity f
        JOIN dim_user u ON u.user_id = f.user_id
        WHERE u.country <> 'unknown' AND {BASE_FILTER}
        GROUP BY u.country
        HAVING COUNT(*) >= 5
        ORDER BY n_users DESC
        LIMIT 8
    """
    return run_query(sql, _filters(date_from, date_to, country, search, category))


@app.get("/api/kpis/gender_balance")
def kpi_gender_balance(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
):
    """Extra KPI: the structural driver behind the match-rate gap — platform
    gender ratio and swipe volume per person, not just the outcome gap itself."""
    sql = f"""
        SELECT u.gender,
               COUNT(*) AS n_users,
               SUM(f.swipe_likes) AS total_likes_sent,
               ROUND(AVG(f.swipe_likes), 0) AS avg_likes_per_user
        FROM fact_user_activity f
        JOIN dim_user u ON u.user_id = f.user_id
        WHERE {BASE_FILTER}
        GROUP BY u.gender
    """
    rows = run_query(sql, _filters(date_from, date_to, country, search, category))
    by_gender = {r["gender"]: r for r in rows}
    m = by_gender.get("M", {})
    f = by_gender.get("F", {})
    n_m, n_f = m.get("n_users") or 0, f.get("n_users") or 0
    ratio = round(n_m / n_f, 1) if n_f else None
    return {
        "by_gender": rows,
        "gender_ratio_m_per_f": ratio,
        "message": (
            f"Men outnumber women roughly {ratio}:1 on this platform, and send "
            f"{round((m.get('avg_likes_per_user') or 0) / (f.get('avg_likes_per_user') or 1), 1)}x "
            f"as many likes per person. A much larger pool of men is competing for a much "
            f"smaller pool of women, which alone would lower the average man's odds of a "
            f"match even before any difference in individual selectivity."
        ) if ratio else None,
    }


@app.get("/api/filters/countries")
def list_countries():
    sql = """
        SELECT country, COUNT(*) AS n
        FROM dim_user
        WHERE country <> 'unknown'
        GROUP BY country
        ORDER BY n DESC
        LIMIT 30
    """
    return run_query(sql)
