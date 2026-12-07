import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, BarChart3, Search, UsersRound } from 'lucide-react'
import { useResource } from '../api'
import { FollowButton, PersonRow } from '../components/People'
import { Composer, PostList } from '../components/Posts'
import { DataError, Empty, Heading, Loading, Pager } from '../components/ui'

function CommunityAside() {
  const analytics = useResource('/analytics')
  const suggested = useResource('/users?limit=16')
  const people = suggested.data?.items.filter((user) => !user.isFollowing).slice(0, 4)

  return <aside className="feed-aside">
    <section className="card side-card">
      <div className="section-title"><BarChart3 size={19} /><h2>Your activity</h2></div>
      {analytics.loading && !analytics.data && <Loading />}
      <DataError resource={analytics} />
      {analytics.data && <dl className="mini-stats">
        {['posts', 'followers', 'following'].map((label) => <div key={label}><dd>{analytics.data.totals[label]}</dd><dt>{label}</dt></div>)}
      </dl>}
      <Link className="side-link" to="/analytics">View analytics <ArrowRight size={15} /></Link>
    </section>
    <section className="card side-card">
      <div className="section-title"><UsersRound size={19} /><h2>People to follow</h2></div>
      {suggested.loading && <Loading />}
      <DataError resource={suggested} />
      {people?.length === 0 && <p className="muted">Find more people in Explore.</p>}
      {people?.map((person) => <div className="suggestion" key={person._id}>
        <PersonRow person={person} /><FollowButton person={person} compact />
      </div>)}
      <Link className="side-link" to="/explore">Explore people <ArrowRight size={15} /></Link>
    </section>
  </aside>
}

export function Feed() {
  const [mode, setMode] = useState('all')
  const [revision, setRevision] = useState(0)
  const [activity, setActivity] = useState(0)

  function posted() {
    setRevision((current) => current + 1)
    setActivity((current) => current + 1)
  }

  return <div className="feed-grid">
    <div className="feed-main">
      <Heading title="Home feed">See what your community is sharing.</Heading>
      <Composer onPost={posted} />
      <div className="tab-row" aria-label="Feed type">
        <button type="button" className={mode === 'all' ? 'selected' : ''} onClick={() => setMode('all')} aria-pressed={mode === 'all'}>For you</button>
        <button type="button" className={mode === 'following' ? 'selected' : ''} onClick={() => setMode('following')} aria-pressed={mode === 'following'}>Following</button>
      </div>
      <PostList mode={mode} key={`${mode}-${revision}`} onChange={() => setActivity((current) => current + 1)} />
    </div>
    <CommunityAside key={activity} />
  </div>
}

function DiscoverResults({ query }) {
  const [page, setPage] = useState(1)
  const data = useResource(`/users?q=${encodeURIComponent(query)}&page=${page}`)
  return <>
    {data.loading && <Loading>Finding people…</Loading>}
    <DataError resource={data} />
    {data.data?.items.length === 0 && <Empty icon={Search} title="No matching people">Try a different name or username.</Empty>}
    <div className="people-grid">
      {data.data?.items.map((person) => <article className="card discover-card" key={person._id}>
        <div><PersonRow person={person} showStatus /><p>{person.bio || 'Commonroom member'}</p></div>
        <FollowButton person={person} />
      </article>)}
    </div>
    {data.data && <Pager page={page} more={data.data.hasMore} onChange={setPage} />}
  </>
}

export function Explore() {
  const [params] = useSearchParams()
  const query = params.get('q') || ''
  return <div className="wide-column">
    <Heading title="Explore">{query ? `People matching “${query}”` : 'Find people and follow what they share.'}</Heading>
    <DiscoverResults key={query} query={query} />
  </div>
}
