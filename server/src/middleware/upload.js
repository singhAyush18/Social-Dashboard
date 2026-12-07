import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileTypeFromBuffer } from 'file-type'
import multer from 'multer'
import { env } from '../config/env.js'
import { HttpError } from './http.js'

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 4096, parts: 6 },
  fileFilter: (_req, file, done) => done(imageTypes.has(file.mimetype)
    ? null : new HttpError(400, 'Choose a JPEG, PNG, or WebP image.'), true),
}).single('image')

export async function saveImage(file) {
  if (!file) return ''
  const kind = await fileTypeFromBuffer(file.buffer).catch(() => null)
  if (!kind || !imageTypes.has(kind.mime)) throw new HttpError(400, 'The uploaded file is not a supported image.')
  await mkdir(env.uploads, { recursive: true })
  const filename = `${randomUUID()}.${kind.ext}`
  await writeFile(join(env.uploads, filename), file.buffer, { flag: 'wx' })
  return `/uploads/${filename}`
}

export async function removeImage(image) {
  const filename = /^\/uploads\/([a-f0-9-]+\.(?:jpg|png|webp))$/.exec(image)?.[1]
  if (!filename) return
  try {
    await unlink(join(env.uploads, filename))
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not remove an unused image:', error.message)
  }
}
