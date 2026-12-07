import { useCallback, useEffect, useState } from 'react'

const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const origin = /^https?:/.test(base) ? new URL(base).origin : ''
export const media = (path) => path?.startsWith('/uploads/') ? origin + path : path

export async function api(path, { body, ...options } = {}) {
  const multipart = body instanceof FormData
  let response
  try {
    response = await fetch(base + path, {
      credentials: 'include', ...options,
      ...(body === undefined ? {} : {
        body: multipart ? body : JSON.stringify(body),
        ...(multipart ? {} : { headers: { 'Content-Type': 'application/json' } }),
      }),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Could not connect. Check the server and try again.', { cause: error })
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    const error = new Error(data?.message || 'The server is unavailable. Please try again.')
    error.status = response.status
    throw error
  }
  return data
}

export function useResource(path) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  const reload = useCallback(() => setVersion((current) => current + 1), [])

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api(path, { signal: controller.signal }).then(
      (data) => setResult({ data, path, version }),
      (error) => {
        if (error.name !== 'AbortError') setResult({ error, path, version })
      },
    )
    return () => controller.abort()
  }, [path, version])

  const current = result?.path === path ? result : null
  return { ...current, loading: Boolean(path && current?.version !== version), reload }
}

export function relativeTime(value) {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000)
  const formats = [[86400 * 30, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute']]
  const entry = formats.find(([size]) => Math.abs(seconds) >= size)
  return entry ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(seconds / entry[0]), entry[1]) : 'just now'
}

export function chatTime(value) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}
