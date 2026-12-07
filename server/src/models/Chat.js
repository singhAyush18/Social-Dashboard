import mongoose from 'mongoose'

const conversationSchema = new mongoose.Schema({
  pair: { type: String, unique: true, required: true, select: false },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  lastMessage: { type: String, default: '' },
  lastMessageAt: Date,
}, { timestamps: true })
conversationSchema.index({ members: 1, lastMessageAt: -1 })

const messageSchema = new mongoose.Schema({
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  body: { type: String, required: true },
  clientId: { type: String, required: true },
}, { timestamps: true })
messageSchema.index({ conversation: 1, _id: -1 })
messageSchema.index({ conversation: 1, sender: 1, clientId: 1 }, { unique: true })

export const Conversation = mongoose.model('Conversation', conversationSchema)
export const Message = mongoose.model('Message', messageSchema)
