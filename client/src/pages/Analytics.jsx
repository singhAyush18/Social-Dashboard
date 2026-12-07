import { Link } from 'react-router-dom'
import { BarChart3, FileText, Heart, MessageCircle, UserPlus, UsersRound } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useResource } from '../api'
import { DataError, Empty, Heading, Loading } from '../components/ui'

const statCards = [
  ['Posts', 'posts', FileText], ['Likes received', 'likes', Heart], ['Comments received', 'comments', MessageCircle],
  ['Followers', 'followers', UsersRound], ['Following', 'following', UserPlus],
]
const formatDay = (date) => new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(new Date(date))
const tick = { fontSize: 11, fill: '#606b62' }

export default function Analytics() {
  const analytics = useResource('/analytics')
  return <div className="wide-column">
    <Heading title="Analytics">Track how people engage with your posts.</Heading>
    {analytics.loading && <Loading>Calculating engagement…</Loading>}
    <DataError resource={analytics} />
    {analytics.data && <>
      <dl className="stats-grid">
        {statCards.map(([label, key, Icon]) => <div className="card stat" key={key}>
          <span className="stat-icon"><Icon size={19} strokeWidth={1.7} /></span><dt>{label}</dt><dd>{analytics.data.totals[key]}</dd>
        </div>)}
      </dl>
      <div className="charts-grid">
        <section className="card chart-card">
          <h2>Engagement</h2><p>Likes and comments received over the last 7 days, in UTC.</p>
          <div className="chart"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.data.trend} margin={{ top: 10, right: 10, bottom: 0, left: -17 }}>
              <CartesianGrid vertical={false} stroke="#e7ece6" /><XAxis dataKey="date" tickFormatter={formatDay} tick={tick} tickLine={false} axisLine={false} />
              <YAxis tick={tick} allowDecimals={false} tickLine={false} axisLine={false} /><Tooltip /><Legend />
              <Line type="monotone" dataKey="likes" name="Likes" stroke="#2f684f" strokeWidth={2.75} isAnimationActive={false} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="comments" name="Comments" stroke="#a46142" strokeWidth={2.75} isAnimationActive={false} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer></div>
        </section>
        <section className="card chart-card">
          <h2>Posting activity</h2><p>Posts published per day over the last 7 days, in UTC.</p>
          <div className="chart"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.data.trend} margin={{ top: 10, right: 10, bottom: 20, left: -17 }}>
              <CartesianGrid vertical={false} stroke="#e7ece6" /><XAxis dataKey="date" tickFormatter={formatDay} tick={tick} tickLine={false} axisLine={false} />
              <YAxis tick={tick} allowDecimals={false} tickLine={false} axisLine={false} /><Tooltip />
              <Bar dataKey="posts" name="Posts" fill="#4e876a" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer></div>
        </section>
      </div>
      <section className="card popular-card">
        <h2>Most popular posts</h2><p>Ranked by total likes and comments.</p>
        {analytics.data.popular.length === 0 ? <Empty icon={BarChart3} title="No posts to rank" action="Open feed" to="/" /> :
          <ul>{analytics.data.popular.map((post) => <li key={post._id}>
            <Link to={`/posts/${post._id}`}>{post.body || 'Photo post'}</Link>
            <span><Heart size={15} />{post.likes}<MessageCircle size={15} />{post.comments}</span>
          </li>)}</ul>}
      </section>
    </>}
  </div>
}
