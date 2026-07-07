import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts'

export default function TopCountriesChart({ data }) {
  const sorted = [...(data || [])].sort((a, b) => b.match_rate_pct - a.match_rate_pct)
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={sorted} layout="vertical" margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#fbcfe8" />
        <XAxis type="number" unit="%" tick={{ fill: '#374151', fontSize: 12 }} />
        <YAxis type="category" dataKey="country" width={110} tick={{ fill: '#374151', fontSize: 12 }} />
        <Tooltip formatter={(v, name, props) => [`${v}%  (n=${props.payload.n_users})`, 'Match rate']} />
        <Bar dataKey="match_rate_pct" fill="#e11d48" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
