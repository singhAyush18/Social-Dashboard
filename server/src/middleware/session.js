import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { Session, User, publicUserFields } from '../models/User.js'
import { HttpError } from './http.js'

const cookieName = 'commonroom_session'
const maxAge = 7 * 24 * 60 * 60 * 1000
const authOptions = { issuer: 'commonroom', audience: 'commonroom-web' }
const cookieOptions = { httpOnly: true, secure: env.secure, sameSite: 'lax', path: '/' }
const claimsFrom = (token) => {
  try {
    return jwt.verify(token, env.secret, { ...authOptions, algorithms: ['HS256'] })
  } catch {
    return null
  }
}

export async function startSession(res, user) {
  const id = randomUUID()
  await Session.create({ _id: id, user: user._id, expiresAt: new Date(Date.now() + maxAge) })
  const token = jwt.sign({}, env.secret, {
    ...authOptions, algorithm: 'HS256', subject: String(user._id), jwtid: id, expiresIn: maxAge / 1000,
  })
  res.cookie(cookieName, token, { ...cookieOptions, maxAge })
}

export async function endSession(req, res) {
  const claims = claimsFrom(req.cookies[cookieName])
  if (claims) await Session.deleteOne({ _id: claims.jti, user: claims.sub })
  res.clearCookie(cookieName, cookieOptions)
  return claims?.jti
}

export async function verifySession(token) {
  const claims = claimsFrom(token)
  if (!claims || !await Session.exists({ _id: claims.jti, user: claims.sub, expiresAt: { $gt: new Date() } })) {
    throw new HttpError(401, 'Please sign in to continue.')
  }
  return claims
}

export async function authenticate(req, _res, next) {
  const claims = await verifySession(req.cookies[cookieName])
  const user = await User.findById(claims.sub).select(`${publicUserFields} email`).lean()
  if (!user) throw new HttpError(401, 'Please sign in to continue.')
  req.user = user
  next()
}

export function socketToken(request) {
  const cookies = (request.headers.cookie || '').split(';').map((part) => part.trim())
  return cookies.find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1)
}
