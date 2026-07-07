-- ============================================================
-- Swipe Equity Dashboard — Analytics-Ready Schema (PostgreSQL)
-- Dimensional model: 1 fact table + 2 dimension tables
-- ============================================================

DROP TABLE IF EXISTS fact_user_activity CASCADE;
DROP TABLE IF EXISTS dim_user CASCADE;
DROP TABLE IF EXISTS dim_age_band CASCADE;

-- ---------------------------------------------------------------
-- dim_age_band: lookup for age bucketing (drill-down level 2)
-- ---------------------------------------------------------------
CREATE TABLE dim_age_band (
    age_band_id     SERIAL PRIMARY KEY,
    age_band_label  VARCHAR(10) NOT NULL UNIQUE,   -- e.g. '18-24'
    min_age         INT NOT NULL,
    max_age         INT NOT NULL,
    sort_order      INT NOT NULL
);

-- ---------------------------------------------------------------
-- dim_user: one row per anonymised SwipeStats profile
-- ---------------------------------------------------------------
CREATE TABLE dim_user (
    user_id         VARCHAR(64) PRIMARY KEY,       -- source _id
    gender          VARCHAR(10)  NOT NULL,           -- 'M' / 'F'
    interested_in   VARCHAR(10),
    user_age        INT,
    age_band_id     INT REFERENCES dim_age_band(age_band_id),
    country         VARCHAR(64),
    city_name       VARCHAR(128),
    education       TEXT,
    has_instagram   BOOLEAN,
    has_spotify     BOOLEAN,
    create_date     DATE
);

-- ---------------------------------------------------------------
-- fact_user_activity: swipe/match/conversation behaviour, grain =
-- one row per user (the natural grain of the source export)
-- ---------------------------------------------------------------
CREATE TABLE fact_user_activity (
    user_id                     VARCHAR(64) PRIMARY KEY REFERENCES dim_user(user_id),
    swipe_likes                 BIGINT NOT NULL DEFAULT 0,
    swipe_passes                BIGINT NOT NULL DEFAULT 0,
    no_of_matches               BIGINT NOT NULL DEFAULT 0,
    no_of_msgs_sent             BIGINT NOT NULL DEFAULT 0,
    no_of_msgs_received         BIGINT NOT NULL DEFAULT 0,
    nr_of_conversations         BIGINT NOT NULL DEFAULT 0,
    nr_of_one_msg_conversations BIGINT NOT NULL DEFAULT 0,
    nr_of_ghostings              BIGINT NOT NULL DEFAULT 0,
    sum_app_opens               BIGINT NOT NULL DEFAULT 0,
    no_of_days                  BIGINT NOT NULL DEFAULT 0,
    match_rate                  NUMERIC(6,4),        -- no_of_matches / swipe_likes
    likes_received_proxy        BIGINT               -- see ETL notes: proxy for "likes received"
);

CREATE INDEX idx_fact_user_gender ON dim_user (gender);
CREATE INDEX idx_fact_user_ageband ON dim_user (age_band_id);

-- ---------------------------------------------------------------
-- Analytics views the API queries directly (keeps SQL logic in
-- one auditable place instead of scattered across endpoints)
-- ---------------------------------------------------------------

-- KPI 1 + 3: match rate by gender, and the gender gap
CREATE OR REPLACE VIEW v_match_rate_by_gender AS
SELECT
    u.gender,
    COUNT(*)                                   AS n_users,
    SUM(f.swipe_likes)                         AS total_likes_sent,
    SUM(f.no_of_matches)                       AS total_matches,
    ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
FROM fact_user_activity f
JOIN dim_user u ON u.user_id = f.user_id
WHERE f.swipe_likes > 0
GROUP BY u.gender;

-- KPI 4: gender gap by age band (drill-down level 1: age band, level 2: country)
CREATE OR REPLACE VIEW v_match_rate_by_agegender AS
SELECT
    b.age_band_label,
    b.sort_order,
    u.gender,
    COUNT(*)                                   AS n_users,
    SUM(f.swipe_likes)                         AS total_likes_sent,
    SUM(f.no_of_matches)                       AS total_matches,
    ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
FROM fact_user_activity f
JOIN dim_user u ON u.user_id = f.user_id
JOIN dim_age_band b ON b.age_band_id = u.age_band_id
WHERE f.swipe_likes > 0
GROUP BY b.age_band_label, b.sort_order, u.gender;

-- KPI 2: like concentration among top 10% of male profiles
CREATE OR REPLACE VIEW v_like_concentration AS
WITH ranked AS (
    SELECT
        f.user_id,
        f.likes_received_proxy,
        NTILE(10) OVER (ORDER BY f.likes_received_proxy DESC) AS decile
    FROM fact_user_activity f
    JOIN dim_user u ON u.user_id = f.user_id
    WHERE u.gender = 'M' AND f.likes_received_proxy IS NOT NULL
)
SELECT
    SUM(likes_received_proxy) FILTER (WHERE decile = 1)::numeric
        / NULLIF(SUM(likes_received_proxy), 0) * 100 AS top10pct_share_pct,
    SUM(likes_received_proxy)                          AS total_likes_received_male
FROM ranked;

-- drill-down level 2: by country within age band + gender
CREATE OR REPLACE VIEW v_match_rate_by_agegender_country AS
SELECT
    b.age_band_label,
    u.gender,
    u.country,
    COUNT(*) AS n_users,
    SUM(f.swipe_likes) AS total_likes_sent,
    SUM(f.no_of_matches) AS total_matches,
    ROUND(SUM(f.no_of_matches)::numeric / NULLIF(SUM(f.swipe_likes),0) * 100, 2) AS match_rate_pct
FROM fact_user_activity f
JOIN dim_user u ON u.user_id = f.user_id
JOIN dim_age_band b ON b.age_band_id = u.age_band_id
WHERE f.swipe_likes > 0 AND u.country IS NOT NULL AND u.country <> 'unknown'
GROUP BY b.age_band_label, u.gender, u.country;
