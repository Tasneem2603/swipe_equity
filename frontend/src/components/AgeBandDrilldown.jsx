import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer, Cell } from 'recharts'
import { getCountryDrill } from '../api'

export default function AgeBandDrilldown({ data, flaggedBand, filters }) {
  const [selectedBand, setSelectedBand] = useState(null)
  const [countryData, setCountryData] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!selectedBand) return
    setLoading(true)
    getCountryDrill(selectedBand, filters).then((rows) => {
      setCountryData(rows)
      setLoading(false)
    })
  }, [selectedBand, filters])

  const handleBarClick = (entry) => {
    setSelectedBand(entry.age_band === selectedBand ? null : entry.age_band)
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="age_band" tick={{ fill: '#374151', fontSize: 13 }} />
          <YAxis tick={{ fill: '#374151', fontSize: 12 }} unit="%" />
          <Tooltip formatter={(v, name) => [`${v}%`, name === 'M' ? 'Men' : 'Women']} />
          <Legend formatter={(v) => (v === 'M' ? 'Men' : 'Women')} />
          <Bar dataKey="M" fill="#f43f5e" radius={[4, 4, 0, 0]} onClick={handleBarClick} cursor="pointer">
            {data.map((d, i) => (
              <Cell key={i} stroke={d.age_band === flaggedBand ? '#fbbf24' : 'none'} strokeWidth={d.age_band === flaggedBand ? 3 : 0} />
            ))}
          </Bar>
          <Bar dataKey="F" fill="#9f1239" radius={[4, 4, 0, 0]} onClick={handleBarClick} cursor="pointer">
            {data.map((d, i) => (
              <Cell key={i} stroke={d.age_band === flaggedBand ? '#fbbf24' : 'none'} strokeWidth={d.age_band === flaggedBand ? 3 : 0} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="hint">Click a bar to drill down into country-level match rates for that age band (level 2). The gold outline marks the automatically flagged widest gap.</p>

      {selectedBand && (
        <div className="drilldown-panel">
          <h4>{selectedBand} — by country</h4>
          {loading && <p>Loading…</p>}
          {!loading && countryData.length === 0 && (
            <p className="hint">No live backend connected, or too few users per country in demo mode to show this level of drill-down.</p>
          )}
          {!loading && countryData.length > 0 && (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={countryData} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis type="number" unit="%" />
                <YAxis type="category" dataKey="country" width={90} />
                <Tooltip formatter={(v) => [`${v}%`, 'Match rate']} />
                <Bar dataKey="match_rate_pct" fill="#e11d48" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  )
}
