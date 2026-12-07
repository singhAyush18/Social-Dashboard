import { useEffect, useState } from 'react'
import { BarChart3, Bell, Compass, House, LogOut, MessageCircle, Search, UserRound } from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLive } from '../state/live'
import { useSession } from '../state/session'
import { Alert, Avatar, Brand, Loading } from './ui'

export function Protected() {
  const { loading, user } = useSession()
  const location = useLocation()
  if (loading) return <Loading>Opening Commonroom…</Loading>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  return <Outlet />
}

function GlobalSearch({ initial }) {
  const [query, setQuery] = useState(initial)
  const navigate = useNavigate()
  return <form className="global-search" role="search" onSubmit={(event) => {
    event.preventDefault()
    navigate(query.trim() ? `/explore?q=${encodeURIComponent(query.trim())}` : '/explore')
  }}>
    <button type="submit" aria-label="Search"><Search size={19} strokeWidth={1.8} /></button>
    <input aria-label="Search people" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} placeholder="Search people…" />
    <button type="submit" className="search-go">Search</button>
  </form>
}

export function Layout() {
  const { user, signOut } = useSession()
  const { unread, connected } = useLive()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const profile = `/profile/${user.username}`
  const links = [
    ['Feed', '/', House], ['Explore', '/explore', Compass], ['Messages', '/messages', MessageCircle],
    ['Notifications', '/notifications', Bell], ['Analytics', '/analytics', BarChart3], ['Profile', profile, UserRound],
  ]

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  async function logout() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (problem) {
      setError(problem.message)
      setBusy(false)
    }
  }

  return <div className="workspace">
    <a href="#main-content" className="skip">Skip to content</a>
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Main navigation" className="sidebar-nav">
        {links.map(([name, to, Icon]) => <NavLink key={name} to={to} aria-label={name} end={name === 'Feed'}>
          <Icon size={20} strokeWidth={1.8} /><span>{name}</span>
          {name === 'Notifications' && unread > 0 && <small className="nav-count">{unread > 99 ? '99+' : unread}</small>}
        </NavLink>)}
      </nav>
      <div className="sidebar-person">
        <Link className="user-row" to={profile}><Avatar person={user} size={35} />
          <span><strong>{user.name}</strong><small>@{user.username}</small></span>
        </Link>
        <button className="icon-button" title="Sign out" aria-label="Sign out" onClick={logout} disabled={busy}><LogOut size={18} /></button>
      </div>
    </aside>
    <div className="workspace-body">
      <header className="topbar">
        <div className="mobile-brand"><Brand /></div>
        <GlobalSearch key={pathname === '/explore' ? params.get('q') : 'global'} initial={pathname === '/explore' ? (params.get('q') || '') : ''} />
        <div className="topbar-actions">
          <span className={`live-indicator ${connected ? 'connected' : ''}`} title={connected ? 'Real-time updates connected' : 'Real-time updates disconnected'}>
            <span />{connected ? 'Live' : 'Offline'}
          </span>
          <Link to="/notifications" className="icon-button bell-button" aria-label={`Notifications, ${unread} unread`}><Bell size={21} strokeWidth={1.75} />
            {unread > 0 && <span className="bell-dot" />}
          </Link>
          <Link to={profile} aria-label="My profile"><Avatar person={user} size={34} /></Link>
        </div>
      </header>
      <main id="main-content" className="workspace-main" tabIndex="-1">
        <Alert>{error}</Alert>
        <Outlet />
      </main>
    </div>
  </div>
}
