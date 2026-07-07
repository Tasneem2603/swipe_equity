import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts'

export default function TrendChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#fbcfe8" />
        <XAxis dataKey="year" tick={{ fill: '#374151', fontSize: 12 }} />
        <YAxis tick={{ fill: '#374151', fontSize: 12 }} unit="%" />
        <Tooltip formatter={(v, name) => [`${v}%`, name === 'M' ? 'Men' : 'Women']} labelFormatter={(y) => `Signup year ${y}`} />
        <Legend formatter={(v) => (v === 'M' ? 'Men' : 'Women')} />
        <Line type="monotone" dataKey="F" stroke="#9f1239" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
        <Line type="monotone" dataKey="M" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  )
}
