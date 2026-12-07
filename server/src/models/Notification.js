import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['like', 'comment', 'follow', 'message'], required: true },
  target: { type: String, required: true },
  eventKey: { type: String, unique: true, required: true, select: false },
  readAt: { type: Date, default: null },
  occurredAt: { type: Date, default: Date.now },
})
schema.index({ recipient: 1, occurredAt: -1 })
schema.index({ recipient: 1, readAt: 1 })

export const Notification = mongoose.model('Notification', schema)
