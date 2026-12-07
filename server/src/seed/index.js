import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { connectDatabase } from '../config/database.js'
import { User, Follow } from '../models/User.js'
import { Post } from '../models/Post.js'
import { Notification } from '../models/Notification.js'
import { Conversation, Message } from '../models/Chat.js'
import { profiles, posts, commentText } from './data.js'

const password = 'CommonroomDemo123!'
const now = Date.now()
const hoursAgo = (count) => new Date(now - count * 3600_000)

async function seed() {
  await connectDatabase()
  await Promise.all([User, Follow, Post, Notification, Conversation, Message].map((model) => model.init()))
  const passwordHash = await bcrypt.hash(password, 12)
  const users = []
  for (const [username, name, bio] of profiles) {
    users.push(await User.findOneAndUpdate({ username }, { $setOnInsert: {
      name, email: `${username}@commonroom.example`, bio, passwordHash, avatar: `/demo/${username}.webp`,
    } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }).lean())
  }

  for (const [index, user] of users.entries()) {
    for (const step of [1, 2, 4]) {
      const target = users[(index + step) % users.length]
      await Follow.updateOne({ user: user._id, target: target._id },
        { $setOnInsert: { createdAt: hoursAgo(75), updatedAt: hoursAgo(75) } }, { upsert: true, timestamps: false })
    }
  }

  const saved = []
  for (const [index, [authorIndex, body, photo]] of posts.entries()) {
    const age = 1.5 + index * 7
    const likes = Array.from({ length: 2 + index % 4 }, (_, step) => ({
      user: users[(authorIndex + step + 1) % users.length]._id,
      createdAt: hoursAgo(age * (0.8 - step * 0.1)),
    }))
    const comments = Array.from({ length: 1 + index % 3 }, (_, step) => ({
      author: users[(authorIndex + step + 2) % users.length]._id,
      body: commentText[(index + step) % commentText.length],
      createdAt: hoursAgo(age * (0.7 - step * 0.12)),
    }))
    saved.push(await Post.findOneAndUpdate({ seedKey: `demo-${index}` }, { $setOnInsert: {
      author: users[authorIndex]._id, body, image: photo ? `/demo/${photo}.webp` : '', likes, comments, createdAt: hoursAgo(age), updatedAt: hoursAgo(age),
    } }, { upsert: true, timestamps: false, returnDocument: 'after', setDefaultsOnInsert: true }).lean())
  }

  const [maya, alex] = users
  const members = [String(maya._id), String(alex._id)].sort()
  const pair = members.join(':')
  const conversation = await Conversation.findOneAndUpdate({ pair }, { $setOnInsert: {
    members, lastMessage: 'Absolutely! I’ll send you my notes later.', lastMessageAt: hoursAgo(3), createdAt: hoursAgo(5), updatedAt: hoursAgo(3),
  } }, { upsert: true, timestamps: false, returnDocument: 'after' }).lean()
  const messages = [
    [alex, 'Hey Maya! Are you still collecting ideas for the print project?'],
    [maya, 'Yes! I’m working on the first color studies this week.'],
    [alex, 'Absolutely! I’ll send you my notes later.'],
  ]
  for (const [index, [sender, body]] of messages.entries()) {
    await Message.updateOne({ conversation: conversation._id, sender: sender._id, clientId: `seed-${index}` },
      { $setOnInsert: { body, createdAt: hoursAgo(5 - index), updatedAt: hoursAgo(5 - index) } },
      { upsert: true, timestamps: false })
  }

  const sample = saved[2]
  const notices = [
    [maya, alex, 'message', conversation._id, 'seed-maya-message'],
    [maya, users[2], 'like', sample._id, 'seed-maya-like'],
    [maya, users[6], 'follow', users[6]._id, 'seed-maya-follow'],
    [alex, maya, 'comment', saved[0]._id, 'seed-alex-comment'],
  ]
  for (const [index, [recipient, actor, type, target, eventKey]] of notices.entries()) {
    await Notification.updateOne({ eventKey }, { $setOnInsert: {
      recipient: recipient._id, actor: actor._id, type, target: String(target), occurredAt: hoursAgo(3 + index),
    } }, { upsert: true })
  }
  console.log(`Seed complete. ${users.length} demo accounts, ${saved.length} posts, follows, comments, likes, and a sample conversation.`)
}

try {
  await seed()
} catch (error) {
  console.error('Seed failed:', error.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
