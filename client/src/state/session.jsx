import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api'

const Session = createContext()

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    api('/auth/me', { signal: controller.signal }).then(setUser).catch(() => {}).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [])

  async function signIn(mode, body) {
    const account = await api(`/auth/${mode}`, { method: 'POST', body })
    setUser(account)
  }

  async function signOut() {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return <Session.Provider value={{ user, loading, setUser, signIn, signOut }}>{children}</Session.Provider>
}

export function useSession() {
  return useContext(Session)
}
