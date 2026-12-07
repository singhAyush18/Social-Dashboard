import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  bio: { type: String, default: '' },
  avatar: { type: String, default: '' },
}, { timestamps: true })

const sessionSchema = new mongoose.Schema({
  _id: String,
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
})
sessionSchema.index({ user: 1 })

const followSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  target: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })
followSchema.index({ user: 1, target: 1 }, { unique: true })
followSchema.index({ target: 1 })

export const User = mongoose.model('User', userSchema)
export const Session = mongoose.model('Session', sessionSchema)
export const Follow = mongoose.model('Follow', followSchema)
export const publicUserFields = 'name username bio avatar'
export const profileUserFields = 'name username avatar'
