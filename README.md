# Swipe Equity Dashboard

**Is online dating really as unequal as people say it is?**
A full-stack analytics dashboard (FastAPI + PostgreSQL + React/Recharts) that measures match-rate
inequality between men and women on Tinder, using real, consented, anonymised export data from
SwipeStats — built for the M.Sc. AI in Business "Student-Defined Research Task" (Task 2).

## Stack

| Layer | Tech |
|---|---|
| ETL | Python (pandas), logged, idempotent |
| Database | PostgreSQL (dimensional model: 1 fact + 2 dims) |
| API | FastAPI, SQL-driven KPI endpoints |
| Frontend | React + Vite + Recharts |

Chosen per the module's "Full-stack web" stack option — the ETL is still fully coded in
Python/SQL, satisfying the guidance that a chosen stack never exempts you from a reproducible
data-prep layer.

## Project layout

```
project/
├── docker-compose.yml        # one command spins up db + etl + backend
├── etl/
│   ├── raw_tinder_export.csv # source data (SwipeStats-style export)
│   ├── etl.py                # extract → transform → load
│   ├── schema.sql            # DDL + analytics views
│   └── etl.log               # generated on run
├── backend/
│   └── app/main.py           # FastAPI KPI endpoints
├── frontend/
│   └── src/                  # React dashboard (Vite + Recharts)
└── docs/
    ├── Schema_Diagram.docx       # ERD + column docs + source-to-target mapping
    ├── UX_Justification.docx     # chart-type, colour, layout, accessibility rationale
    ├── Recommendation_Memo.docx  # 1-page memo to a dating app's product team
    └── erd.png
```

## Running it

### Option A — Docker Compose (recommended)
```bash
cd project
docker compose up --build
```
This starts Postgres, runs the ETL once to populate it, then starts the API on
`http://localhost:8000`. Then, in a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### Option B — Manual
```bash
# 1. Start Postgres locally (or via `docker run -e POSTGRES_PASSWORD=swipe ... postgres:16`)
#    and create a database + user matching etl/etl.py's default connection string,
#    or pass your own with --db-url.

# 2. Run the ETL
cd etl
pip install -r ../backend/requirements.txt
python etl.py --csv raw_tinder_export.csv --db-url postgresql://swipe:swipe@localhost:5432/swipe_equity

# 3. Start the API
cd ../backend
pip install -r requirements.txt
uvicorn app.main:app --reload

# 4. Start the frontend
cd ../frontend
npm install
npm run dev
```

### Demo mode (no database required)
If the frontend can't reach the API (e.g. `VITE_API_URL` unset and nothing running on
`localhost:8000`), every chart falls back automatically to `frontend/src/sample_data.json` —
a snapshot of the real KPI output from an actual ETL run against the included dataset. This
keeps the dashboard demoable even without spinning up Postgres, while the live path (Docker
Compose, above) exercises the full ETL → Postgres → FastAPI → React chain end to end.

## The data story (KPIs)

1. **Match rate by gender** — women ≈ 37%, men ≈ 3% of likes sent.
2. **Like concentration** — the top 10% of male profiles absorb ≈ 61% of all match activity among men.
3. **Gender gap** — women's rate minus men's rate, ≈ 34 percentage points overall.
4. **Age-band breakdown** — the gap widens to > 40 points in the 25-34 band.
5. **Most extreme gap** — auto-flagged: currently the 25-34 age band.

## Known limitation (documented, not hidden)

The export is aggregated per user and does not expose the *receiving* side of each swipe, so a
true "likes received" count per profile can't be reconstructed. `no_of_matches` is used as a
proxy for attention received (a match requires reciprocated interest, so it's a verifiable lower
bound). This is disclosed in the ETL code comments, the schema doc, and the dashboard's own
narrative panel — see the caveat noted in the original proposal (KPI 4/5 depend on a usable age
field with enough sample size per band, which was verified during the ETL build: bands above
45-54 have too few users to be reliable and are shown with `n` counts so the audience can judge
that for themselves).
