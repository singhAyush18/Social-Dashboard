import { z } from 'zod'
import { Follow, User, publicUserFields } from '../models/User.js'
import { Post } from '../models/Post.js'
import { escapeSearch, HttpError, pageInput, parse, usernameInput } from '../middleware/http.js'
import { removeImage, saveImage } from '../middleware/upload.js'
import { notify } from '../services/notifications.js'

const editInput = z.object({
  username: usernameInput.optional(),
  name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(300).optional(),
})

async function findUser(input) {
  const profile = await User.findOne({ username: parse(usernameInput, input) }).select(publicUserFields).lean()
  if (!profile) throw new HttpError(404, 'User not found.')
  return profile
}

export async function userProfile(req, res) {
  const profile = await findUser(req.params.username)
  const [followers, following, posts, relationship] = await Promise.all([
    Follow.countDocuments({ target: profile._id }),
    Follow.countDocuments({ user: profile._id }),
    Post.countDocuments({ author: profile._id }),
    Follow.exists({ user: req.user._id, target: profile._id }),
  ])
  res.json({ ...profile, followers, following, posts, isFollowing: Boolean(relationship) })
}

export async function searchUsers(req, res) {
  const { q, page, limit } = parse(z.object({
    ...pageInput, q: z.string().trim().max(80).default(''),
  }), req.query)
  const filter = { _id: { $ne: req.user._id } }
  if (q) {
    const pattern = { $regex: escapeSearch(q.replace(/^@/, '')), $options: 'i' }
    filter.$or = [{ name: pattern }, { username: pattern }]
  }
  const people = await User.find(filter).select(publicUserFields)
    .sort({ createdAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit + 1).lean()
  const rows = people.slice(0, limit)
  const follows = await Follow.find({ user: req.user._id, target: { $in: rows.map((item) => item._id) } }).distinct('target')
  const targets = new Set(follows.map(String))
  res.json({ items: rows.map((person) => ({ ...person, isFollowing: targets.has(String(person._id)) })), hasMore: people.length > limit })
}

export async function editProfile(req, res) {
  const input = parse(editInput, req.body ?? {})
  if (!req.file && !Object.keys(input).length) throw new HttpError(400, 'Enter at least one profile change.')
  const image = await saveImage(req.file)
  if (image) input.avatar = image
  let old
  try {
    old = await User.findByIdAndUpdate(req.user._id, input, { runValidators: true })
      .select(`${publicUserFields} email`).lean()
    if (!old) throw new HttpError(404, 'User not found.')
  } catch (error) {
    await removeImage(image)
    throw error
  }
  if (image && old.avatar) await removeImage(old.avatar)
  res.json({ ...old, ...input })
}

export async function changeFollow(req, res) {
  const profile = await findUser(req.params.username)
  if (String(profile._id) === String(req.user._id)) throw new HttpError(400, 'You cannot follow your own account.')
  const filter = { user: req.user._id, target: profile._id }
  const isFollowing = req.method === 'PUT'
  if (isFollowing) {
    const result = await Follow.updateOne(filter, { $setOnInsert: filter }, { upsert: true })
      .catch((error) => { if (error.code !== 11000) throw error })
    if (result?.upsertedCount) {
      await notify(req.app.locals.io, {
        recipient: profile._id, actor: req.user._id, type: 'follow', target: String(req.user._id),
        eventKey: `follow:${req.user._id}:${profile._id}`,
      })
    }
  } else {
    await Follow.deleteOne(filter)
  }
  res.json({ isFollowing, followers: await Follow.countDocuments({ target: profile._id }) })
}
