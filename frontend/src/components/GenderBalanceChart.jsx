import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell, LabelList } from 'recharts'

const COLORS = { M: '#f43f5e', F: '#9f1239' }
const NAMES = { M: 'Men', F: 'Women' }

function toChartData(byGender, key) {
  return (byGender || []).map(d => ({ gender: NAMES[d.gender] || d.gender, key: d.gender, value: d[key] }))
}

export default function GenderBalanceChart({ data }) {
  const byGender = data?.by_gender || []
  const userCounts = toChartData(byGender, 'n_users')
  const avgLikes = toChartData(byGender, 'avg_likes_per_user')

  return (
    <div>
      <div className="two-col-charts">
        <div>
          <p className="chart-subtitle">Users on the platform</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={userCounts} margin={{ top: 20, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#fbcfe8" />
              <XAxis dataKey="gender" tick={{ fill: '#374151', fontSize: 13 }} />
              <YAxis tick={{ fill: '#374151', fontSize: 12 }} />
              <Tooltip formatter={(v) => [v, 'Users']} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={80}>
                {userCounts.map((d, i) => <Cell key={i} fill={COLORS[d.key]} />)}
                <LabelList dataKey="value" position="top" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div>
          <p className="chart-subtitle">Average likes sent per person</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={avgLikes} margin={{ top: 20, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#fbcfe8" />
              <XAxis dataKey="gender" tick={{ fill: '#374151', fontSize: 13 }} />
              <YAxis tick={{ fill: '#374151', fontSize: 12 }} />
              <Tooltip formatter={(v) => [v.toLocaleString(), 'Avg. likes sent']} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={80}>
                {avgLikes.map((d, i) => <Cell key={i} fill={COLORS[d.key]} />)}
                <LabelList dataKey="value" position="top" formatter={(v) => v.toLocaleString()} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      {data?.message && <p className="explainer">{data.message}</p>}
    </div>
  )
}
