import { Server } from 'socket.io'
import { env } from '../config/env.js'
import { notificationBridge } from '../config/redis.js'
import { socketToken, verifySession } from '../middleware/session.js'
import { HttpError } from '../middleware/http.js'
import { sendMessage } from '../services/chat.js'
import { publishToUser } from '../services/notifications.js'

export async function bindSockets(server) {
  const io = new Server(server, {
    cors: { origin: env.origin, credentials: true },
    allowRequest: (req, callback) => callback(null, !req.headers.origin || req.headers.origin === env.origin),
    maxHttpBufferSize: 16 * 1024,
  })
  const presence = new Map()
  io.use(async (socket, next) => {
    try {
      socket.data.claims = await verifySession(socketToken(socket.request))
      next()
    } catch {
      next(new Error('Please sign in to connect.'))
    }
  })

  io.on('connection', (socket) => {
    const { sub: user, jti, exp } = socket.data.claims
    socket.join([`user:${user}`, `session:${jti}`])
    const count = presence.get(user) || 0
    presence.set(user, count + 1)
    socket.emit('presence:list', [...presence.keys()])
    if (!count) socket.broadcast.emit('presence:change', { user, online: true })
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, exp * 1000 - Date.now()))
    expiry.unref()

    let windowStarted = Date.now()
    let sent = 0
    socket.on('message:send', async (input, acknowledge) => {
      if (typeof acknowledge !== 'function') return
      const now = Date.now()
      if (now - windowStarted >= 10_000) {
        windowStarted = now
        sent = 0
      }
      if (++sent > 15) return acknowledge({ ok: false, message: 'Please wait before sending more messages.' })
      try {
        await verifySession(socketToken(socket.request))
        acknowledge({ ok: true, item: await sendMessage(io, user, input) })
      } catch (error) {
        if (!(error instanceof HttpError)) console.error(error)
        acknowledge({ ok: false, message: error instanceof HttpError ? error.message : 'Could not send the message.' })
      }
    })

    socket.on('disconnect', () => {
      clearTimeout(expiry)
      const remaining = (presence.get(user) || 1) - 1
      if (remaining > 0) presence.set(user, remaining)
      else {
        presence.delete(user)
        io.emit('presence:change', { user, online: false })
      }
    })
  })

  io.notificationBridge = await notificationBridge((recipient, item) => publishToUser(io, recipient, 'notification:new', item))
  return io
}
