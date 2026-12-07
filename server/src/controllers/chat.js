import { z } from 'zod'
import { Conversation, Message } from '../models/Chat.js'
import { User, profileUserFields } from '../models/User.js'
import { openConversation, sendMessage } from '../services/chat.js'
import { HttpError, idInput, pageInput, parse } from '../middleware/http.js'

function summary(conversation, user) {
  const { _id, lastMessage, lastMessageAt, createdAt, members } = conversation
  return { _id, lastMessage, lastMessageAt, createdAt, other: members.find((member) => String(member._id) !== String(user)) }
}

export async function conversations(req, res) {
  const { page, limit } = parse(z.object(pageInput), req.query)
  const user = req.user._id
  const list = await Conversation.find({ members: user }).sort({ lastMessageAt: -1, updatedAt: -1, _id: -1 })
    .skip((page - 1) * limit).limit(limit + 1).populate('members', profileUserFields).lean()
  res.json({ items: list.slice(0, limit).map((item) => summary(item, user)), hasMore: list.length > limit })
}

export async function startConversation(req, res) {
  const { userId } = parse(z.object({ userId: idInput }), req.body)
  const self = String(req.user._id)
  if (userId === self) throw new HttpError(400, 'Choose another person to message.')
  if (!await User.exists({ _id: userId })) throw new HttpError(404, 'User not found.')
  const members = [self, userId].sort()
  const pair = members.join(':')
  let conversation
  try {
    conversation = await Conversation.findOneAndUpdate({ pair }, { $setOnInsert: { members, pair } },
      { upsert: true, returnDocument: 'after' }).populate('members', profileUserFields).lean()
  } catch (error) {
    if (error.code !== 11000) throw error
    conversation = await Conversation.findOne({ pair }).populate('members', profileUserFields).lean()
  }
  res.status(201).json(summary(conversation, self))
}

export async function conversationDetail(req, res) {
  const conversation = await openConversation(req.params.id, req.user._id)
  await Conversation.populate(conversation, { path: 'members', select: profileUserFields })
  res.json(summary(conversation, req.user._id))
}

export async function history(req, res) {
  const conversation = await openConversation(req.params.id, req.user._id)
  const { before, limit } = parse(z.object({ before: idInput.optional(), limit: pageInput.limit }), req.query)
  const filter = { conversation: conversation._id }
  if (before) filter._id = { $lt: before }
  const items = await Message.find(filter).select('-__v -updatedAt').sort({ _id: -1 }).limit(limit + 1).lean()
  res.json({ items: items.slice(0, limit).reverse(), hasMore: items.length > limit })
}

export async function postMessage(req, res) {
  const message = await sendMessage(req.app.locals.io, req.user._id, { ...req.body, conversationId: req.params.id })
  res.status(201).json(message)
}
