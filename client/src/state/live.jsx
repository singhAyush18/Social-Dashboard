import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { useResource } from '../api'
import { useSession } from './session'

const Live = createContext(null)

export function LiveProvider({ children }) {
  const { user } = useSession()
  const userId = user?._id
  const socket = useMemo(() => userId ? io(import.meta.env.VITE_SOCKET_URL || undefined, {
    autoConnect: false, withCredentials: true,
  }) : null, [userId])
  const [online, setOnline] = useState([])
  const [connected, setConnected] = useState(false)
  const { data, reload } = useResource(userId ? '/notifications/unread' : null)

  useEffect(() => {
    if (!socket) return
    const connect = () => { setConnected(true); reload() }
    const disconnect = () => { setConnected(false); setOnline([]) }
    const presence = ({ user: id, online: active }) => setOnline((current) =>
      active ? [...new Set([...current, id])] : current.filter((person) => person !== id))
    socket.on('connect', connect)
    socket.on('disconnect', disconnect)
    socket.on('presence:list', setOnline)
    socket.on('presence:change', presence)
    socket.on('notification:new', reload)
    socket.connect()
    return () => {
      socket.disconnect()
      socket.off('connect', connect)
      socket.off('disconnect', disconnect)
      socket.off('presence:list', setOnline)
      socket.off('presence:change', presence)
      socket.off('notification:new', reload)
    }
  }, [socket, reload])

  return <Live.Provider value={{ socket, connected, online, unread: data?.unread || 0, refreshUnread: reload }}>{children}</Live.Provider>
}

export function useLive() {
  return useContext(Live)
}

export function useSocketEvent(event, handler) {
  const { socket } = useLive()
  useEffect(() => {
    if (!socket) return
    socket.on(event, handler)
    return () => { socket.off(event, handler) }
  }, [event, handler, socket])
}
