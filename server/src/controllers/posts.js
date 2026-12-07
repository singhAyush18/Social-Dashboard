import { z } from 'zod'
import mongoose from 'mongoose'
import { Post } from '../models/Post.js'
import { Follow, User, profileUserFields } from '../models/User.js'
import { HttpError, objectId, pageInput, parse, usernameInput } from '../middleware/http.js'
import { removeImage, saveImage } from '../middleware/upload.js'
import { notify } from '../services/notifications.js'

function postSummary(post, viewer) {
  return {
    _id: post._id, author: post.author, body: post.body, image: post.image, createdAt: post.createdAt,
    likeCount: post.likes.length, commentCount: post.comments.length,
    liked: post.likes.some((like) => String(like.user) === String(viewer)),
  }
}

async function findPost(id) {
  const post = await Post.findById(objectId(id)).populate('author', profileUserFields).lean()
  if (!post) throw new HttpError(404, 'Post not found.')
  return post
}

export async function listPosts(req, res) {
  const { page, limit, mode, username } = parse(z.object({
    ...pageInput, mode: z.enum(['all', 'following']).default('all'), username: usernameInput.optional(),
  }), req.query)
  const filter = {}
  if (username) {
    const author = await User.findOne({ username }).select('_id').lean()
    if (!author) throw new HttpError(404, 'User not found.')
    filter.author = author._id
  } else if (mode === 'following') {
    const followed = await Follow.find({ user: req.user._id }).distinct('target')
    filter.author = { $in: [req.user._id, ...followed] }
  }

  const items = await Post.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1)
    .populate('author', profileUserFields).lean()
  res.json({ items: items.slice(0, limit).map((post) => postSummary(post, req.user._id)), hasMore: items.length > limit })
}

export async function getPost(req, res) {
  res.json(postSummary(await findPost(req.params.id), req.user._id))
}

export async function createPost(req, res) {
  const { body } = parse(z.object({ body: z.string().trim().max(1500).default('') }), req.body ?? {})
  if (!body && !req.file) throw new HttpError(400, 'Write a post or add an image.')
  const image = await saveImage(req.file)
  let post
  try {
    post = await Post.create({ author: req.user._id, body, image })
  } catch (error) {
    await removeImage(image)
    throw error
  }
  await post.populate('author', profileUserFields)
  res.status(201).json(postSummary(post, req.user._id))
}

export async function deletePost(req, res) {
  const _id = objectId(req.params.id)
  const deleted = await Post.findOneAndDelete({ _id, author: req.user._id })
  if (!deleted) {
    if (await Post.exists({ _id })) throw new HttpError(403, 'You can only delete your own posts.')
    throw new HttpError(404, 'Post not found.')
  }
  await removeImage(deleted.image)
  res.status(204).end()
}

export async function changeLike(req, res) {
  const _id = objectId(req.params.id)
  const viewer = req.user._id
  const liked = req.method === 'PUT'
  const post = liked
    ? await Post.findOneAndUpdate(
      { _id, 'likes.user': { $ne: viewer }, 'likes.2499': { $exists: false } },
      { $push: { likes: { user: viewer, createdAt: new Date() } } },
      { returnDocument: 'after' },
    ).lean()
    : await Post.findOneAndUpdate({ _id }, { $pull: { likes: { user: viewer } } }, { returnDocument: 'after' }).lean()
  if (liked && post) {
    await notify(req.app.locals.io, {
      recipient: post.author, actor: viewer, type: 'like', target: post._id, eventKey: `like:${viewer}:${post._id}`,
    })
  }
  const current = post || await Post.findById(_id).lean()
  if (!current) throw new HttpError(404, 'Post not found.')
  const didLike = current.likes.some((like) => String(like.user) === String(viewer))
  if (liked && !didLike) throw new HttpError(409, 'This post has reached its like limit.')
  res.json({ liked: didLike, likeCount: current.likes.length })
}

export async function listComments(req, res) {
  const post = await Post.findById(objectId(req.params.id)).select('comments')
    .populate('comments.author', profileUserFields).lean()
  if (!post) throw new HttpError(404, 'Post not found.')
  res.json(post.comments)
}

export async function createComment(req, res) {
  const _id = objectId(req.params.id)
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(500) }), req.body)
  const comment = { _id: new mongoose.Types.ObjectId(), author: req.user._id, body, createdAt: new Date() }
  const post = await Post.findOneAndUpdate({ _id, 'comments.499': { $exists: false } },
    { $push: { comments: comment } }, { returnDocument: 'after' }).select('author comments').lean()
  if (!post) {
    if (!await Post.exists({ _id })) throw new HttpError(404, 'Post not found.')
    throw new HttpError(409, 'This post has reached its comment limit.')
  }
  await notify(req.app.locals.io, {
    recipient: post.author, actor: req.user._id, type: 'comment', target: post._id, eventKey: `comment:${comment._id}`,
  })
  const { name, username, avatar } = req.user
  res.status(201).json({ comment: { ...comment, author: { _id: req.user._id, name, username, avatar } }, commentCount: post.comments.length })
}

export async function deleteComment(req, res) {
  const _id = objectId(req.params.id)
  const commentId = objectId(req.params.commentId)
  const comment = { _id: commentId, author: req.user._id }
  const post = await Post.findOneAndUpdate({ _id, comments: { $elemMatch: comment } },
    { $pull: { comments: comment } }, { returnDocument: 'after' }).select('comments').lean()
  if (!post) {
    if (await Post.exists({ _id, 'comments._id': commentId })) throw new HttpError(403, 'You can only delete your own comments.')
    throw new HttpError(404, 'Comment not found.')
  }
  res.json({ commentCount: post.comments.length })
}
