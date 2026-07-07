import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell, LabelList } from 'recharts'

const COLORS = { M: '#f43f5e', F: '#9f1239' }
const NAMES = { M: 'Men', F: 'Women' }

export default function GenderRateChart({ data }) {
  const chartData = (data || []).map(d => ({
    gender: NAMES[d.gender] || d.gender,
    key: d.gender,
    match_rate_pct: d.match_rate_pct,
  }))

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
        <XAxis dataKey="gender" tick={{ fill: '#374151', fontSize: 13 }} />
        <YAxis tick={{ fill: '#374151', fontSize: 12 }} unit="%" />
        <Tooltip formatter={(v) => [`${v}%`, 'Match rate']} />
        <Bar dataKey="match_rate_pct" radius={[6, 6, 0, 0]} maxBarSize={90}>
          {chartData.map((d, i) => (
            <Cell key={i} fill={COLORS[d.key] || '#94a3b8'} />
          ))}
          <LabelList dataKey="match_rate_pct" position="top" formatter={(v) => `${v}%`} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
