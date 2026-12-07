import mongoose from 'mongoose'

const author = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
const likeSchema = new mongoose.Schema({ user: author, createdAt: { type: Date, required: true } }, { _id: false })
const commentSchema = new mongoose.Schema({
  author,
  body: { type: String, required: true },
  createdAt: { type: Date, required: true },
})
const postSchema = new mongoose.Schema({
  author,
  body: { type: String, default: '' },
  image: { type: String, default: '' },
  likes: { type: [likeSchema], default: [] },
  comments: { type: [commentSchema], default: [] },
  seedKey: { type: String, select: false },
}, { timestamps: true })
postSchema.index({ createdAt: -1, _id: -1 })
postSchema.index({ author: 1, createdAt: -1, _id: -1 })
postSchema.index({ seedKey: 1 }, { unique: true, sparse: true })

export const Post = mongoose.model('Post', postSchema)
