import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useSession } from '../state/session'
import { Alert, Brand, Loading } from '../components/ui'

export function Auth({ registering = false }) {
  const { user, loading, signIn } = useSession()
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const from = typeof state?.from === 'string' && /^\/(?!\/)/.test(state.from) ? state.from : '/'

  if (loading) return <Loading>Opening Commonroom…</Loading>
  if (user) return <Navigate to={from} replace />

  async function enter(mode, input) {
    setBusy(true)
    setError('')
    try {
      await signIn(mode, input)
    } catch (problem) {
      setError(problem.message)
      setBusy(false)
    }
  }

  return <main className="auth-page">
    <div className="auth-picture">
      <Brand />
      <div className="auth-photo-copy"><h1>A place to keep in touch.</h1>
        <span>Share a moment, start a conversation, and see how your community grows.</span></div>
    </div>
    <section className="auth-content">
      <div className="auth-form-wrap">
        <div className="auth-mobile-brand"><Brand /></div>
        <h2>{registering ? 'Create your account' : 'Welcome back'}</h2>
        <p>{registering ? 'Join the conversation on Commonroom.' : 'Sign in to see your feed and messages.'}</p>
        <form className="form" onSubmit={(event) => {
          event.preventDefault()
          enter(registering ? 'register' : 'login', Object.fromEntries(new FormData(event.currentTarget)))
        }}>
          {registering ? <>
            <label>Display name<input name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>
            <label>Username<input name="username" autoComplete="username" minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" required /></label>
            <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          </> : <label>Email or username<input name="identifier" autoComplete="username" maxLength={254} required /></label>}
          <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={8} maxLength={72} required /></label>
          <Alert>{error}</Alert>
          <button disabled={busy} className="button primary">{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}<ArrowRight size={17} /></button>
        </form>
        {!registering && <button className="button secondary demo-button" disabled={busy}
          onClick={() => enter('login', { identifier: 'maya', password: 'CommonroomDemo123!' })}>Try the demo</button>}
        <p className="auth-switch">{registering ? 'Already have an account?' : 'New to Commonroom?'}{' '}
          <Link to={registering ? '/login' : '/register'} state={state}>{registering ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </div>
    </section>
  </main>
}
