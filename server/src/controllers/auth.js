import bcrypt from 'bcrypt'
import { z } from 'zod'
import { User } from '../models/User.js'
import { endSession, startSession } from '../middleware/session.js'
import { HttpError, parse, usernameInput } from '../middleware/http.js'

const password = z.string().min(8, 'Use at least 8 characters.').max(72)
  .refine((value) => Buffer.byteLength(value) <= 72, 'Use a password of at most 72 bytes.')
const registration = z.object({
  username: usernameInput,
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password,
})
const credentials = z.object({ identifier: z.string().trim().toLowerCase().min(1).max(254), password })

function safeAccount(user) {
  const { _id, name, username, email, bio, avatar } = user
  return { _id, name, username, email, bio, avatar }
}

export async function register(req, res) {
  const { password: secret, ...fields } = parse(registration, req.body)
  const user = await User.create({ ...fields, passwordHash: await bcrypt.hash(secret, 12) })
  await startSession(res, user)
  res.status(201).json(safeAccount(user))
}

export async function login(req, res) {
  const { identifier, password: secret } = parse(credentials, req.body)
  const field = identifier.includes('@') ? 'email' : 'username'
  const user = await User.findOne({ [field]: identifier }).select('+passwordHash')
  if (!user || !await bcrypt.compare(secret, user.passwordHash)) throw new HttpError(401, 'Incorrect username, email, or password.')
  await startSession(res, user)
  res.json(safeAccount(user))
}

export function account(req, res) {
  res.json(safeAccount(req.user))
}

export async function logout(req, res) {
  const id = await endSession(req, res)
  if (id) req.app.locals.io.to(`session:${id}`).disconnectSockets(true)
  res.status(204).end()
}
