import { z } from 'zod'
import { Conversation, Message } from '../models/Chat.js'
import { HttpError, idInput, objectId, parse } from '../middleware/http.js'
import { notify, publishToUser } from './notifications.js'

export async function openConversation(id, user) {
  const conversation = await Conversation.findOne({ _id: objectId(id), members: user }).lean()
  if (!conversation) throw new HttpError(404, 'Conversation not found.')
  return conversation
}

export async function sendMessage(io, user, input) {
  const { conversationId, clientId, body } = parse(z.object({
    conversationId: idInput, clientId: z.uuid(), body: z.string().trim().min(1).max(2000),
  }), input)
  const conversation = await openConversation(conversationId, user)
  const filter = { conversation: conversation._id, sender: user, clientId }
  let message
  let created = true
  try {
    message = (await Message.create({ ...filter, body })).toObject()
  } catch (error) {
    if (error.code !== 11000) throw error
    message = await Message.findOne(filter).lean()
    if (!message) throw error
    if (message.body !== body) throw new HttpError(409, 'This message ID was already used with different text.')
    created = false
  }
  await Conversation.updateOne({
    _id: conversation._id, $or: [{ lastMessageAt: { $lte: message.createdAt } }, { lastMessageAt: { $exists: false } }],
  }, { lastMessage: message.body, lastMessageAt: message.createdAt })
  const { _id, sender, createdAt } = message
  const payload = { _id, conversation: conversation._id, sender, body, clientId, createdAt }
  if (created) {
    for (const member of conversation.members) publishToUser(io, member, 'message:new', payload)
    const recipient = conversation.members.find((member) => String(member) !== String(user))
    await notify(io, { recipient, actor: user, type: 'message', target: conversation._id, eventKey: `message:${_id}` })
      .catch((error) => console.error('Could not notify recipient:', error.message))
  }
  return payload
}
