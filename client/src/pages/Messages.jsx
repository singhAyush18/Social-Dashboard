import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { ArrowLeft, MessageCircle, Plus, Send } from 'lucide-react'
import { api, chatTime, relativeTime, useResource } from '../api'
import { useLive, useSocketEvent } from '../state/live'
import { useSession } from '../state/session'
import { Alert, Avatar, DataError, Empty, Heading, Loading, Pager } from '../components/ui'

function mergeMessages(...sets) {
  const byId = new Map(sets.flat().map((item) => [item._id, item]))
  return [...byId.values()].sort((first, second) => first.createdAt.localeCompare(second.createdAt) || first._id.localeCompare(second._id))
}

function ConversationIndex({ selected }) {
  const [page, setPage] = useState(1)
  const chats = useResource(`/conversations?page=${page}`)
  const { online } = useLive()
  useSocketEvent('message:new', chats.reload)
  useSocketEvent('connect', chats.reload)
  return <section className={`conversation-index ${selected ? 'thread-selected' : ''}`} aria-label="Conversations">
    <div className="inbox-top"><h2>Inbox</h2><Link className="icon-button" to="/explore" title="New conversation" aria-label="New conversation"><Plus size={20} /></Link></div>
    {chats.loading && !chats.data && <Loading>Loading chats…</Loading>}
    <DataError resource={chats} />
    {chats.data?.items.length === 0 && <div className="inbox-empty"><p className="muted">No conversations yet.</p><Link to="/explore">Find someone to message</Link></div>}
    {chats.data?.items.map((chat) => <NavLink key={chat._id} className="conversation-link" to={`/messages/${chat._id}`}>
      <Avatar person={chat.other} size={42} presence={online.includes(chat.other?._id)} />
      <span className="conversation-copy"><strong>{chat.other?.name || 'Member'}</strong><small>{chat.lastMessage || 'Start a conversation'}</small></span>
      {chat.lastMessageAt && <time dateTime={chat.lastMessageAt}>{relativeTime(chat.lastMessageAt)}</time>}
    </NavLink>)}
    {chats.data && <Pager page={page} more={chats.data.hasMore} onChange={setPage} />}
  </section>
}

function Thread({ id, person }) {
  const { user } = useSession()
  const { online, socket, connected } = useLive()
  const chatHistory = useResource(`/conversations/${id}/messages?limit=30`)
  const [additional, setAdditional] = useState([])
  const [older, setOlder] = useState(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [live, setLive] = useState([])
  const attempt = useRef(null)
  const scroll = useRef(null)
  const messages = mergeMessages(additional, chatHistory.data?.items || [], live)
  const last = messages.at(-1)?._id

  const onMessage = useCallback((message) => {
    if (message.conversation === id) setLive((current) => mergeMessages(current, [message]))
  }, [id])
  useSocketEvent('message:new', onMessage)
  useSocketEvent('connect', chatHistory.reload)

  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [last])

  async function loadPrevious() {
    setLoadingOlder(true)
    setError('')
    try {
      const first = messages[0]?._id
      const data = await api(`/conversations/${id}/messages?limit=30&before=${first}`)
      setAdditional((current) => mergeMessages(current, data.items))
      setOlder(data.hasMore)
    } catch (problem) {
      setError(problem.message)
    } finally {
      setLoadingOlder(false)
    }
  }

  async function send(event) {
    event.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    setError('')
    if (attempt.current?.body !== body) attempt.current = { clientId: crypto.randomUUID(), body }
    const input = { ...attempt.current, conversationId: id }
    try {
      let ack
      if (connected && socket?.connected) {
        try { ack = await socket.timeout(3500).emitWithAck('message:send', input) } catch { /* Retry using the same client ID. */ }
      }
      if (ack && !ack.ok) throw new Error(ack.message)
      const item = ack?.item ?? await api(`/conversations/${id}/messages`, { method: 'POST', body: input })
      onMessage(item)
      setDraft('')
      attempt.current = null
    } catch (problem) {
      setError(problem.message)
    } finally {
      setSending(false)
    }
  }

  const active = online.includes(person?._id)
  return <section className="thread" aria-label={`Conversation with ${person?.name || 'member'}`}>
    <div className="thread-top">
      <Link className="icon-button back-to-inbox" to="/messages" aria-label="Back to inbox"><ArrowLeft size={19} /></Link>
      <Link className="person-line" to={`/profile/${person?.username}`}>
        <Avatar person={person} size={41} presence={active} />
        <span><strong>{person?.name || 'Member'}</strong><small>{active ? 'Online' : 'Offline'}</small></span>
      </Link>
    </div>
    <div className="thread-body" ref={scroll} role="log" aria-label="Chat history" aria-live="polite">
      {chatHistory.loading && !chatHistory.data && <Loading>Loading chat history…</Loading>}
      <DataError resource={chatHistory} />
      {(older ?? chatHistory.data?.hasMore) && <button className="button secondary small load-older" onClick={loadPrevious}
        disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Load earlier messages'}</button>}
      {chatHistory.data && !messages.length && <div className="inbox-empty">Say hello to start the conversation.</div>}
      {messages.map((message) => <div key={message._id} className={`message-row ${message.sender === user._id ? 'mine' : 'theirs'}`}>
        <p>{message.body}</p><time dateTime={message.createdAt}>{chatTime(message.createdAt)}</time>
      </div>)}
    </div>
    <form className="send-form" onSubmit={send}>
      <Alert>{error}</Alert>
      <div>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} aria-label="Message text"
          maxLength={2000} placeholder="Write a message…" disabled={sending} />
        <button className="button primary" aria-label="Send message" disabled={!draft.trim() || sending}><Send size={17} /><span>Send</span></button>
      </div>
    </form>
  </section>
}

export function Messages() {
  const { id } = useParams()
  const detail = useResource(id ? `/conversations/${encodeURIComponent(id)}` : null)
  return <div className="wide-column">
    <Heading title="Messages">Private conversations with your community.</Heading>
    <div className="card messaging">
      <ConversationIndex selected={id} />
      {id ? detail.data ? <Thread key={id} id={id} person={detail.data.other} /> :
        <div className="thread-error"><Link className="icon-button back-to-inbox" to="/messages" aria-label="Back to inbox"><ArrowLeft size={19} /></Link>
          {detail.loading && <Loading>Opening conversation…</Loading>}<DataError resource={detail} /></div>
        : <div className="thread-empty"><Empty icon={MessageCircle} title="Choose a conversation" action="Find people" to="/explore">
          Open a chat from your inbox or start a new one.
        </Empty></div>}
    </div>
  </div>
}
