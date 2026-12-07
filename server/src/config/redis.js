import { randomUUID } from 'node:crypto'
import { createClient } from 'redis'
import { env } from './env.js'

const channel = 'commonroom:notifications:v1'

export async function notificationBridge(receive) {
  if (!env.redis) return null
  const instance = randomUUID()
  const publisher = createClient({ url: env.redis, socket: { connectTimeout: 2500, reconnectStrategy: false } })
  const subscriber = publisher.duplicate()
  for (const client of [publisher, subscriber]) {
    client.on('error', (error) => console.warn('Redis notifications:', error.message))
  }
  function close() {
    for (const client of [publisher, subscriber]) {
      if (client.isOpen) client.destroy()
    }
  }
  try {
    await Promise.all([publisher.connect(), subscriber.connect()])
    await subscriber.subscribe(channel, (payload) => {
      try {
        const packet = JSON.parse(payload)
        if (packet.instance !== instance && /^[a-f0-9]{24}$/i.test(packet.recipient) && packet.item?._id) {
          receive(packet.recipient, packet.item)
        }
      } catch {
        console.warn('Ignored malformed notification event.')
      }
    })
    return {
      publish: (recipient, item) => publisher.publish(channel, JSON.stringify({ instance, recipient, item })),
      close,
    }
  } catch (error) {
    close()
    console.warn('Redis unavailable. Notifications will continue on this server:', error.message)
    return null
  }
}
