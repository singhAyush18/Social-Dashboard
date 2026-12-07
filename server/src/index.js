import { createServer } from 'node:http'
import mongoose from 'mongoose'
import { app } from './app.js'
import { connectDatabase } from './config/database.js'
import { env, validateConfig } from './config/env.js'
import { bindSockets } from './sockets/index.js'
import { User, Follow, Session } from './models/User.js'
import { Notification } from './models/Notification.js'
import { Post } from './models/Post.js'
import { Conversation, Message } from './models/Chat.js'

try {
  validateConfig()
  await connectDatabase()
  await Promise.all([User, Follow, Session, Notification, Post, Conversation, Message].map((model) => model.init()))
  const server = createServer(app)
  const io = await bindSockets(server)
  app.locals.io = io
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(env.port, env.host, resolve)
  })
  console.log(`Commonroom API and Socket.IO listening on ${env.host}:${env.port}`)

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, async () => {
      io.notificationBridge?.close()
      await io.close()
      await mongoose.disconnect()
      process.exit(0)
    })
  }
} catch (error) {
  console.error('Could not start Commonroom:', error.message)
  await mongoose.disconnect()
  process.exitCode = 1
}
