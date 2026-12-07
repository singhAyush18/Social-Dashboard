import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ImagePlus, LogOut, Pencil } from 'lucide-react'
import { api, useResource } from '../api'
import { useSession } from '../state/session'
import { FollowButton, MessageButton } from '../components/People'
import { PostList } from '../components/Posts'
import { acceptImage, Alert, Avatar, DataError, Heading, ImagePreview, Loading } from '../components/ui'

function ProfileEditor({ person, onClose }) {
  const { setUser } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)
  const navigate = useNavigate()
  async function update(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (file) form.set('image', file)
    setBusy(true)
    setError('')
    try {
      const user = await api('/users/me', { method: 'PATCH', body: form })
      setUser(user)
      onClose(true)
      navigate(`/profile/${user.username}`, { replace: true })
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }
  return <form className="card form profile-editor" onSubmit={update}>
    <h2>Edit profile</h2>
    <div className="form-row">
      <label>Display name<input name="name" defaultValue={person.name} minLength={2} maxLength={80} required /></label>
      <label>Username<input name="username" defaultValue={person.username} minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" required /></label>
    </div>
    <label>Biography<textarea name="bio" defaultValue={person.bio} maxLength={300} rows="3" /></label>
    <label className="upload-label"><ImagePlus size={17} />Profile picture<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
      const selected = event.target.files[0]
      const issue = acceptImage(selected)
      setError(issue)
      if (!issue) setFile(selected || null)
      event.target.value = ''
    }} /></label>
    <ImagePreview file={file} clear={() => setFile(null)} />
    <Alert>{error}</Alert>
    <div className="form-buttons">
      <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      <button className="button secondary" type="button" disabled={busy} onClick={() => onClose(false)}>Cancel</button>
    </div>
  </form>
}

function ProfileDetails({ person, onEdited }) {
  const { user, signOut } = useSession()
  const navigate = useNavigate()
  const owner = person._id === user._id
  const [editing, setEditing] = useState(false)
  const [followers, setFollowers] = useState(null)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  async function logout() {
    setError('')
    setLoggingOut(true)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (problem) {
      setError(problem.message)
      setLoggingOut(false)
    }
  }

  return <>
    <section className="card profile-header">
      <div className="profile-banner" />
      <div className="profile-content">
        <div className="profile-head-row">
          <Avatar person={person} size={78} />
          <div className="form-buttons">
            {owner ? <>
              <button className="button secondary" type="button" onClick={() => setEditing(!editing)}><Pencil size={16} />Edit profile</button>
              <button className="icon-button secondary" type="button" title="Sign out" aria-label="Sign out of profile" onClick={logout} disabled={loggingOut}><LogOut size={17} /></button>
            </> : <><FollowButton person={person} onChange={(data) => setFollowers(data.followers)} /><MessageButton person={person} /></>}
          </div>
        </div>
        <h2>{person.name}</h2>
        <p className="muted">@{person.username}</p>
        {person.bio && <p className="profile-bio">{person.bio}</p>}
        <dl className="profile-stats">{[
          ['Posts', person.posts], ['Followers', followers ?? person.followers], ['Following', person.following],
        ].map(([label, count]) => <div key={label}><dd>{count}</dd><dt>{label}</dt></div>)}</dl>
        <Alert>{error}</Alert>
      </div>
    </section>
    {editing && <ProfileEditor person={person} onClose={(modified) => {
      setEditing(false)
      if (modified) onEdited()
    }} />}
    <h2 className="profile-post-title">Posts</h2>
    <PostList username={person.username} emptyTitle="No posts yet" onChange={onEdited} />
  </>
}

export function Profile() {
  const { username } = useParams()
  const profile = useResource(`/users/${encodeURIComponent(username)}`)
  return <div className="single-column">
    <Heading title="Profile" />
    {profile.loading && !profile.data && <Loading>Loading profile…</Loading>}
    <DataError resource={profile} />
    {profile.error?.status === 404 && <Link to="/explore" className="button secondary">Explore people</Link>}
    {profile.data && <ProfileDetails key={username} person={profile.data} onEdited={profile.reload} />}
  </div>
}
