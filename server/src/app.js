import { existsSync } from 'node:fs'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { handleError, HttpError } from './middleware/http.js'
import { api } from './routes/index.js'

export const app = express()
app.use(helmet({
  strictTransportSecurity: env.secure ? undefined : false,
  crossOriginResourcePolicy: { policy: 'same-site' },
  contentSecurityPolicy: { directives: {
    imgSrc: ["'self'", 'data:', 'blob:'],
    connectSrc: ["'self'", env.origin, env.origin.replace(/^http/, 'ws')],
    upgradeInsecureRequests: env.secure ? [] : null,
  } },
}))
app.use('/api', cors({ origin: env.origin, credentials: true }), (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  const origin = req.get('Origin')
  if (origin && origin !== env.origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    throw new HttpError(403, 'Request origin is not allowed.')
  }
  next()
}, express.json({ limit: '24kb' }), cookieParser(), api)

app.use('/uploads', express.static(env.uploads, { index: false, maxAge: '1d' }))
if (existsSync(env.dist)) {
  app.use(express.static(env.dist))
  app.get('/{*path}', (req, res, next) => {
    if (!req.accepts('html') || /^\/(?:uploads|assets|demo|socket\.io)\//.test(req.path)) return next()
    res.sendFile('index.html', { root: env.dist })
  })
}
app.use((_req, _res, next) => next(new HttpError(404, 'Page not found.')))
app.use(handleError)
