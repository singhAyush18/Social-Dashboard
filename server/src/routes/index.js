import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import mongoose from 'mongoose'
import { account, login, logout, register } from '../controllers/auth.js'
import { changeFollow, editProfile, searchUsers, userProfile } from '../controllers/users.js'
import { changeLike, createComment, createPost, deleteComment, deletePost, getPost, listComments, listPosts } from '../controllers/posts.js'
import { conversationDetail, conversations, history, postMessage, startConversation } from '../controllers/chat.js'
import { listNotifications, readAllNotifications, readNotification, unreadNotifications } from '../controllers/notifications.js'
import { analytics } from '../controllers/analytics.js'
import { authenticate } from '../middleware/session.js'
import { imageUpload } from '../middleware/upload.js'
import { HttpError } from '../middleware/http.js'

const authLimit = rateLimit({
  windowMs: 15 * 60_000, limit: 50, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please try again later.' },
})
const writeLimit = rateLimit({
  windowMs: 60_000, limit: 70, standardHeaders: 'draft-8', legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  skip: (req) => ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
  message: { message: 'Please wait before trying again.' },
})

export const api = Router()
api.get('/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1
  res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'database unavailable' })
})
api.post('/auth/register', authLimit, register)
api.post('/auth/login', authLimit, login)
api.post('/auth/logout', logout)
api.use(authenticate, writeLimit)
api.get('/auth/me', account)
api.get('/users', searchUsers)
api.patch('/users/me', imageUpload, editProfile)
api.get('/users/:username', userProfile)
api.put('/users/:username/follow', changeFollow)
api.delete('/users/:username/follow', changeFollow)
api.get('/posts', listPosts)
api.post('/posts', imageUpload, createPost)
api.get('/posts/:id', getPost)
api.delete('/posts/:id', deletePost)
api.put('/posts/:id/like', changeLike)
api.delete('/posts/:id/like', changeLike)
api.get('/posts/:id/comments', listComments)
api.post('/posts/:id/comments', createComment)
api.delete('/posts/:id/comments/:commentId', deleteComment)
api.get('/conversations', conversations)
api.post('/conversations', startConversation)
api.get('/conversations/:id', conversationDetail)
api.get('/conversations/:id/messages', history)
api.post('/conversations/:id/messages', postMessage)
api.get('/notifications', listNotifications)
api.get('/notifications/unread', unreadNotifications)
api.patch('/notifications/read-all', readAllNotifications)
api.patch('/notifications/:id/read', readNotification)
api.get('/analytics', analytics)
api.use((_req, _res, next) => next(new HttpError(404, 'API route not found.')))
