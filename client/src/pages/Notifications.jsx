import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Check, Heart, MessageCircle, Send, UserPlus } from 'lucide-react'
import { api, relativeTime, useResource } from '../api'
import { useLive, useSocketEvent } from '../state/live'
import { Alert, Avatar, DataError, Empty, Heading, Loading, Pager } from '../components/ui'

const types = {
  like: [Heart, 'liked your post'],
  comment: [MessageCircle, 'commented on your post'],
  follow: [UserPlus, 'followed you'],
  message: [Send, 'sent you a message'],
}

function linkFor(item) {
  if (item.type === 'follow') return item.actor?.username ? `/profile/${item.actor.username}` : '/explore'
  if (item.type === 'message') return `/messages/${item.target}`
  return `/posts/${item.target}`
}

export function Notifications() {
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const list = useResource(`/notifications?filter=${filter}&page=${page}`)
  const { refreshUnread } = useLive()
  const navigate = useNavigate()
  useSocketEvent('notification:new', list.reload)
  useSocketEvent('connect', list.reload)

  async function mark(item, navigateAfter = false) {
    setBusy(item?._id || 'all')
    setError('')
    try {
      await api(item ? `/notifications/${item._id}/read` : '/notifications/read-all', { method: 'PATCH' })
      if ((item && list.data?.items.length === 1 && filter === 'unread' && page > 1) || !item) setPage(1)
      list.reload()
      refreshUnread()
      if (navigateAfter) navigate(linkFor(item))
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy('')
    }
  }

  return <div className="single-column">
    <div className="heading-row"><Heading title="Notifications">Keep up with activity around your posts and profile.</Heading>
      <button className="button secondary" disabled={Boolean(busy) || !list.data?.unread} onClick={() => mark()}>
        <Check size={17} />Mark all as read
      </button>
    </div>
    <div className="tab-row"><button className={filter === 'all' ? 'selected' : ''} onClick={() => { setFilter('all'); setPage(1) }}>All</button>
      <button className={filter === 'unread' ? 'selected' : ''} onClick={() => { setFilter('unread'); setPage(1) }}>Unread {list.data?.unread ? `(${list.data.unread})` : ''}</button>
    </div>
    <Alert>{error}</Alert>
    {list.loading && !list.data && <Loading>Loading notifications…</Loading>}
    <DataError resource={list} />
    {list.data?.items.length === 0 && <Empty icon={Bell} title={filter === 'unread' ? 'You’re all caught up' : 'No notifications yet'} />}
    {list.data?.items.length > 0 && <ul className="card notice-list">
      {list.data.items.map((item) => {
        const [Icon, label] = types[item.type]
        return <li key={item._id} className={item.readAt ? '' : 'unread'}>
          <Link to={linkFor(item)} className="notice-link" onClick={(event) => {
            if (!item.readAt && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
              event.preventDefault()
              if (!busy) mark(item, true)
            }
          }}>
            <span className="notice-avatar"><Avatar person={item.actor} /><span><Icon size={12} /></span></span>
            <span><strong>{item.actor?.name || 'Someone'}</strong> {label}<time dateTime={item.occurredAt}>{relativeTime(item.occurredAt)}</time></span>
          </Link>
          {!item.readAt && <button className="icon-button mark-read" title="Mark as read" aria-label="Mark as read"
            disabled={Boolean(busy)} onClick={() => mark(item)}><Check size={16} /></button>}
        </li>
      })}
    </ul>}
    {list.data && <Pager page={page} more={list.data.hasMore} onChange={setPage} />}
  </div>
}
