import { useEffect, useState } from 'react'
import KpiCard from './components/KpiCard'
import GenderRateChart from './components/GenderRateChart'
import AgeBandDrilldown from './components/AgeBandDrilldown'
import ConcentrationChart from './components/ConcentrationChart'
import TrendChart from './components/TrendChart'
import TopCountriesChart from './components/TopCountriesChart'
import GenderBalanceChart from './components/GenderBalanceChart'
import Filters from './components/Filters'
import { getSummary, getConcentration, getAgeGender, getAnomaly, getDeciles, getTrend, getTopCountries, getGenderBalance } from './api'

export default function App() {
  const [filters, setFilters] = useState({})
  const [summary, setSummary] = useState(null)
  const [concentration, setConcentration] = useState(null)
  const [agegender, setAgegender] = useState([])
  const [anomaly, setAnomaly] = useState(null)
  const [deciles, setDeciles] = useState([])
  const [trend, setTrend] = useState([])
  const [topCountries, setTopCountries] = useState([])
  const [genderBalance, setGenderBalance] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      getSummary(filters),
      getConcentration(filters),
      getAgeGender(filters),
      getAnomaly(filters),
      getDeciles(filters),
      getTrend(filters),
      getTopCountries(filters),
      getGenderBalance(filters),
    ]).then(([s, c, a, an, d, t, tc, gb]) => {
      setSummary(s)
      setConcentration(c)
      setAgegender(a)
      setAnomaly(an)
      setDeciles(d)
      setTrend(t)
      setTopCountries(tc)
      setGenderBalance(gb)
      setLoading(false)
    })
  }, [filters])

  const women = summary?.by_gender?.find((r) => r.gender === 'F')
  const men = summary?.by_gender?.find((r) => r.gender === 'M')

  return (
    <div className="app">
      <header className="app-header">
        <h1>Swipe Equity Dashboard</h1>
        <p className="subtitle">
          Is online dating really as unequal as people say? A look at match-rate parity by gender and age,
          built from real, consented Tinder export data.
        </p>
      </header>

      <Filters filters={filters} setFilters={setFilters} />

      {loading && <p className="loading">Loading dashboard…</p>}

      {!loading && (
        <>
          <section className="kpi-row">
            <KpiCard label="Women's match rate" value={`${women?.match_rate_pct ?? '–'}%`} tone="pink" />
            <KpiCard label="Men's match rate" value={`${men?.match_rate_pct ?? '–'}%`} tone="blue" />
            <KpiCard
              label="Gender gap"
              value={`${summary?.gender_gap_pct_points ?? '–'} pts`}
              sub="Women − Men, percentage points"
              tone="amber"
            />
            <KpiCard
              label="Like concentration"
              value={`${concentration?.top10pct_share_pct ?? '–'}%`}
              sub="Share of attention going to top 10% of male profiles"
              tone="purple"
            />
            <KpiCard
              label="Most extreme gap"
              value={anomaly?.flagged_age_band ?? '–'}
              sub={anomaly ? `${anomaly.gap_pct_points} pts gap` : ''}
              tone="red"
            />
            <KpiCard
              label="Gender ratio on platform"
              value={genderBalance?.gender_ratio_m_per_f ? `${genderBalance.gender_ratio_m_per_f}:1` : '–'}
              sub="Men per woman — a likely structural driver of the gap"
              tone="crimson"
            />
          </section>

          <section className="panel">
            <h2>Why men match less: platform gender imbalance</h2>
            <p className="hint">A much larger pool of men is competing for a much smaller pool of women, and sending far more likes each — supply and demand alone would produce a large part of this gap.</p>
            <GenderBalanceChart data={genderBalance} />
          </section>

          <section className="panel">
            <h2>Match rate by gender</h2>
            <GenderRateChart data={summary?.by_gender} />
          </section>

          <section className="panel">
            <h2>Gender gap by age band</h2>
            <AgeBandDrilldown data={agegender} flaggedBand={anomaly?.flagged_age_band} filters={filters} />
          </section>

          <section className="panel">
            <h2>Attention concentration among male profiles</h2>
            <p className="hint">Share of total match activity captured by each decile of male profiles (decile 1 = the most-matched 10%).</p>
            <ConcentrationChart data={deciles} />
          </section>

          <section className="panel">
            <h2>Match rate trend by signup year</h2>
            <p className="hint">Whether the gender gap has narrowed or widened as the platform has grown.</p>
            <TrendChart data={trend} />
          </section>

          <section className="panel">
            <h2>Match rate by country (top by user count)</h2>
            <TopCountriesChart data={topCountries} />
          </section>

          <section className="panel narrative">
            <h2>Findings</h2>
            <ul>
              <li>
                Women match on roughly <strong>{women?.match_rate_pct ?? '–'}%</strong> of the profiles they
                like, versus <strong>{men?.match_rate_pct ?? '–'}%</strong> for men — a gap of{' '}
                <strong>{summary?.gender_gap_pct_points ?? '–'} percentage points</strong>.
              </li>
              <li>
                Among men, the top 10% most-matched profiles account for{' '}
                <strong>{concentration?.top10pct_share_pct ?? '–'}%</strong> of all match activity — attention
                is highly concentrated rather than spread evenly.
              </li>
              <li>{anomaly?.message}</li>
              <li>
                <strong>Why:</strong> {genderBalance?.message}
              </li>
              <li className="caveat">
                Note: "like concentration" uses reciprocated matches as a proxy for attention received, since
                the export does not include the receiving side of each individual swipe.
              </li>
            </ul>
          </section>
        </>
      )}

      <footer className="app-footer">
        Data: SwipeStats-style anonymised Tinder export · M.Sc. AI in Business, SRH Berlin
      </footer>
    </div>
  )
}
