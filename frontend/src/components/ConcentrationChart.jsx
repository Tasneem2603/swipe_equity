import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts'

export default function ConcentrationChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#fbcfe8" />
        <XAxis dataKey="decile" tick={{ fill: '#374151', fontSize: 12 }} label={{ value: 'Decile (1 = most-matched profiles)', position: 'insideBottom', offset: -5, fontSize: 11 }} />
        <YAxis tick={{ fill: '#374151', fontSize: 12 }} unit="%" />
        <Tooltip formatter={(v) => [`${v}%`, 'Share of male attention']} labelFormatter={(l) => `Decile ${l}`} />
        <Bar dataKey="share_pct" radius={[4, 4, 0, 0]} maxBarSize={50}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.decile === 1 ? '#be123c' : '#fda4af'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
