import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, MessageCircle, Plus } from 'lucide-react'
import { api } from '../api'
import { useLive } from '../state/live'
import { Alert, Avatar } from './ui'

export function FollowButton({ person, onChange, compact = false }) {
  const [local, setLocal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const following = local ?? person.isFollowing
  async function follow() {
    setBusy(true)
    setError('')
    try {
      const data = await api(`/users/${encodeURIComponent(person.username)}/follow`, { method: following ? 'DELETE' : 'PUT' })
      setLocal(data.isFollowing)
      onChange?.(data)
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="follow-control">
    <button className={`button ${following ? 'secondary' : 'tint'} ${compact ? 'small' : ''}`} disabled={busy}
      aria-pressed={Boolean(following)} onClick={follow}>
      {!following && <Plus size={15} />}{busy ? 'Saving…' : following ? 'Following' : 'Follow'}
    </button>
    <Alert>{error}</Alert>
  </div>
}

export function MessageButton({ person }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  async function open() {
    setBusy(true)
    setError('')
    try {
      const chat = await api('/conversations', { method: 'POST', body: { userId: person._id } })
      navigate(`/messages/${chat._id}`)
    } catch (problem) {
      setError(problem.message)
      setBusy(false)
    }
  }
  return <div className="follow-control"><button className="button secondary" disabled={busy} onClick={open}>
    <MessageCircle size={16} />{busy ? 'Opening…' : 'Message'}
  </button><Alert>{error}</Alert></div>
}

export function PersonRow({ person, showStatus = false }) {
  const { online } = useLive()
  const active = online.includes(person._id)
  return <Link to={`/profile/${person.username}`} className="person-line">
    <Avatar person={person} presence={showStatus ? active : undefined} />
    <span><strong>{person.name}</strong><small>@{person.username}</small></span>
    {showStatus && <ArrowUpRight size={15} className="person-arrow" />}
  </Link>
}
