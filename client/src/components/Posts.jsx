import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Heart, ImagePlus, MessageCircle, Trash2 } from 'lucide-react'
import { api, media, relativeTime, useResource } from '../api'
import { useSession } from '../state/session'
import { acceptImage, Alert, Avatar, DataError, Empty, ImagePreview, Loading, Pager } from './ui'

export function Composer({ onPost }) {
  const { user } = useSession()
  const input = useRef(null)
  const [body, setBody] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function choose(event) {
    const selected = event.target.files[0]
    const problem = acceptImage(selected)
    setError(problem)
    if (!problem) setFile(selected || null)
    event.target.value = ''
  }

  async function submit(event) {
    event.preventDefault()
    if (!body.trim() && !file) return
    setBusy(true)
    setError('')
    const form = new FormData()
    form.set('body', body)
    if (file) form.set('image', file)
    try {
      await api('/posts', { method: 'POST', body: form })
      setBody('')
      setFile(null)
      onPost()
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }

  return <form className="card composer" onSubmit={submit}>
    <div className="composer-body"><Avatar person={user} size={42} />
      <textarea id="post-body" aria-label="Write a post" placeholder={`Share an update, ${user.name.split(' ')[0]}…`}
        rows="2" maxLength={1500} value={body} onChange={(event) => setBody(event.target.value)} />
    </div>
    <ImagePreview file={file} clear={() => setFile(null)} />
    <Alert>{error}</Alert>
    <div className="composer-actions">
      <input ref={input} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" tabIndex={-1}
        aria-label="Post image" onChange={choose} />
      <button className="text-button" type="button" onClick={() => input.current?.click()}><ImagePlus size={18} />Photo</button>
      <button className="button primary" disabled={busy || (!body.trim() && !file)}>{busy ? 'Posting…' : 'Post'}</button>
    </div>
  </form>
}

function Comments({ post, setCount }) {
  const { user } = useSession()
  const comments = useResource(`/posts/${post._id}/comments`)
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function change(event, comment) {
    event.preventDefault()
    if (!comment && !body.trim()) return
    setBusy(true)
    setError('')
    try {
      const result = await api(`/posts/${post._id}/comments${comment ? `/${comment._id}` : ''}`,
        comment ? { method: 'DELETE' } : { method: 'POST', body: { body } })
      if (!comment) setBody('')
      setCount(result.commentCount)
      comments.reload()
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="comments">
    {comments.loading && !comments.data && <Loading>Loading comments…</Loading>}
    <DataError resource={comments} />
    {comments.data?.length === 0 && <p className="muted">Be the first to comment.</p>}
    {comments.data?.map((comment) => <div className="comment" key={comment._id}>
      <Avatar person={comment.author} size={29} />
      <div className="comment-body"><div><Link to={`/profile/${comment.author?.username}`}>{comment.author?.name || 'Member'}</Link>
        <time dateTime={comment.createdAt}>{relativeTime(comment.createdAt)}</time></div><p>{comment.body}</p></div>
      {comment.author?._id === user._id && <button className="icon-button danger" type="button" aria-label="Delete comment" title="Delete comment"
        disabled={busy} onClick={(event) => change(event, comment)}><Trash2 size={15} /></button>}
    </div>)}
    <form className="comment-form" onSubmit={(event) => change(event)}>
      <input value={body} onChange={(event) => setBody(event.target.value)} maxLength={500} placeholder="Write a comment…" aria-label="Write a comment" />
      <button className="button primary small" disabled={busy || !body.trim()}>Reply</button>
    </form>
    <Alert>{error}</Alert>
  </div>
}

export function PostCard({ post, onDelete, startWithComments = false }) {
  const { user } = useSession()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [interaction, setInteraction] = useState(null)
  const [commentCount, setCommentCount] = useState(null)
  const [commentsOpen, setCommentsOpen] = useState(startWithComments)
  const liked = interaction?.liked ?? post.liked
  const likes = interaction?.likeCount ?? post.likeCount
  const comments = commentCount ?? post.commentCount
  const profile = `/profile/${post.author?.username}`

  async function act(action) {
    setBusy(true)
    setError('')
    try {
      const result = await api(`/posts/${post._id}${action === 'like' ? '/like' : ''}`,
        { method: action === 'like' && !liked ? 'PUT' : 'DELETE' })
      if (action === 'like') setInteraction(result)
      else onDelete()
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }

  return <article className="card post">
    <div className="post-header">
      <Link className="post-person" to={profile}><Avatar person={post.author} size={42} /><span>
        <strong>{post.author?.name || 'Member'}</strong>
        <small>@{post.author?.username} <span>·</span> <time dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time></small>
      </span></Link>
      <div className="post-tools">
        {!startWithComments && <Link className="icon-button" to={`/posts/${post._id}`} title="Open post" aria-label="Open post"><ArrowUpRight size={17} /></Link>}
        {post.author?._id === user._id && <button className="icon-button danger" type="button" disabled={busy} title="Delete post" aria-label="Delete post"
          onClick={() => { if (window.confirm('Delete this post and its comments?')) act('delete') }}><Trash2 size={16} /></button>}
      </div>
    </div>
    {post.body && <p className="post-text">{post.body}</p>}
    {post.image && <img className="post-image" src={media(post.image)} alt={post.body ? 'Image attached to this post' : 'Shared post image'} loading="lazy" />}
    <div className="post-actions">
      <button className={`post-action ${liked ? 'liked' : ''}`} type="button" disabled={busy} aria-label={liked ? 'Unlike post' : 'Like post'}
        aria-pressed={liked} onClick={() => act('like')}><Heart size={18} />{likes}<span> {likes === 1 ? 'like' : 'likes'}</span></button>
      <button className="post-action" type="button" aria-expanded={commentsOpen} onClick={() => setCommentsOpen(!commentsOpen)}>
        <MessageCircle size={18} />{comments}<span> {comments === 1 ? 'comment' : 'comments'}</span></button>
    </div>
    <Alert>{error}</Alert>
    {commentsOpen && <Comments post={post} setCount={setCommentCount} />}
  </article>
}

export function PostList({ mode = 'all', username, emptyTitle = 'Nothing to see yet', onChange }) {
  const [page, setPage] = useState(1)
  const source = useResource(`/posts?mode=${mode}&page=${page}${username ? `&username=${encodeURIComponent(username)}` : ''}`)
  return <div className="timeline">
    {source.loading && !source.data && <Loading>Loading posts…</Loading>}
    <DataError resource={source} />
    {source.data?.items.length === 0 && <Empty icon={MessageCircle} title={emptyTitle}>
      {mode === 'following' ? 'Follow people in Explore to see their posts here.' : 'New posts will appear here.'}
    </Empty>}
    {source.data?.items.map((post) => <PostCard key={post._id} post={post} onDelete={() => {
      if (source.data.items.length === 1 && page > 1) setPage(page - 1)
      else source.reload()
      onChange?.()
    }} />)}
    {source.data && <Pager page={page} more={source.data.hasMore} onChange={(value) => { setPage(value); window.scrollTo(0, 0) }} />}
  </div>
}

export function PostDetail({ id }) {
  const source = useResource(`/posts/${encodeURIComponent(id)}`)
  const navigate = useNavigate()
  return <div className="single-column">
    <Link to="/" className="back-link">← Back to feed</Link>
    {source.loading && <Loading>Loading post…</Loading>}
    <DataError resource={source} />
    {source.data && <PostCard post={source.data} startWithComments onDelete={() => navigate('/', { replace: true })} />}
  </div>
}
