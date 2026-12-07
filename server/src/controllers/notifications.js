import { z } from 'zod'
import { Notification } from '../models/Notification.js'
import { profileUserFields } from '../models/User.js'
import { HttpError, objectId, pageInput, parse } from '../middleware/http.js'

const unreadFilter = (id) => ({ recipient: id, readAt: null })

export async function listNotifications(req, res) {
  const { page, limit, filter } = parse(z.object({
    ...pageInput, filter: z.enum(['all', 'unread']).default('all'),
  }), req.query)
  const recipient = req.user._id
  const [items, unread] = await Promise.all([
    Notification.find(filter === 'unread' ? unreadFilter(recipient) : { recipient }).select('-__v')
      .populate('actor', profileUserFields).sort({ occurredAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1).lean(),
    Notification.countDocuments(unreadFilter(recipient)),
  ])
  res.json({ items: items.slice(0, limit), unread, hasMore: items.length > limit })
}

export async function unreadNotifications(req, res) {
  res.json({ unread: await Notification.countDocuments(unreadFilter(req.user._id)) })
}

export async function readNotification(req, res) {
  const notification = await Notification.findOneAndUpdate({ _id: objectId(req.params.id), recipient: req.user._id },
    { readAt: new Date() }, { returnDocument: 'after' }).select('readAt').lean()
  if (!notification) throw new HttpError(404, 'Notification not found.')
  res.json(notification)
}

export async function readAllNotifications(req, res) {
  await Notification.updateMany(unreadFilter(req.user._id), { readAt: new Date() })
  res.status(204).end()
}
