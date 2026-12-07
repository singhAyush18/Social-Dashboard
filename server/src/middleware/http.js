import mongoose from 'mongoose'
import { z } from 'zod'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function parse(schema, input) {
  const result = schema.safeParse(input)
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw new HttpError(400, issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message)
}

export function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid ID.')
  return value
}

export const idInput = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid ID.').toLowerCase()
export const usernameInput = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, 'Use 3–24 letters, numbers, or underscores.')
export const pageInput = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
}
export function escapeSearch(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message })
  if (error.code === 11000) return res.status(409).json({ message: 'That value is already in use.' })
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' })
  if (error.name === 'MulterError') {
    const large = error.code === 'LIMIT_FILE_SIZE'
    return res.status(large ? 413 : 400).json({ message: large ? 'Images must be 5 MB or smaller.' : 'Invalid image upload.' })
  }
  console.error(error)
  res.status(500).json({ message: 'Something went wrong. Please try again.' })
}
