import { Notification } from '../models/Notification.js'
import { profileUserFields } from '../models/User.js'

const userRoom = (user) => `user:${user}`

export function publishToUser(io, user, event, data) {
  io.to(userRoom(String(user))).emit(event, data)
}

export async function notify(io, { recipient, actor, type, target, eventKey }) {
  if (String(recipient) === String(actor)) return
  const item = await Notification.findOneAndUpdate(
    { eventKey },
    { $set: { recipient, actor, type, target: String(target), occurredAt: new Date(), readAt: null } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).select('-eventKey -__v').populate('actor', profileUserFields).lean()

  publishToUser(io, recipient, 'notification:new', item)
  io.notificationBridge?.publish(String(recipient), item)
    .catch((error) => console.warn('Redis notification publish failed:', error.message))
}
