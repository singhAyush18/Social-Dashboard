import { useEffect, useState } from 'react'
import { ArrowRight, Layers3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { media } from '../api'

export function Brand({ to = '/' }) {
  return <Link className="brand" to={to} aria-label="Commonroom home">
    <span className="brand-icon"><Layers3 size={21} strokeWidth={2.2} /></span>commonroom<span className="brand-dot">.</span>
  </Link>
}

export function Avatar({ person, size = 38, presence }) {
  const [broken, setBroken] = useState('')
  const initials = person?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?'
  const image = media(person?.avatar)
  return <span className="avatar" style={{ '--avatar-size': `${size}px` }} aria-hidden="true">
    {image && image !== broken ? <img src={image} alt="" onError={() => setBroken(image)} /> : initials}
    {presence !== undefined && <span className={`presence ${presence ? 'online' : ''}`} />}
  </span>
}

export function Alert({ children, type = 'error' }) {
  return children ? <p className={`alert ${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</p> : null
}

export function Loading({ children = 'Loading…' }) {
  return <div className="loading" role="status"><span />{children}</div>
}

export function Empty({ icon: Icon, title, children, action, to }) {
  return <div className="empty">
    {Icon && <span className="empty-icon"><Icon size={24} strokeWidth={1.6} /></span>}
    <h2>{title}</h2>{children && <p>{children}</p>}
    {action && <Link className="button primary" to={to}>{action}<ArrowRight size={16} /></Link>}
  </div>
}

export function Heading({ title, children }) {
  return <header className="page-title"><h1>{title}</h1>{children && <p>{children}</p>}</header>
}

export function DataError({ resource }) {
  if (!resource.error) return null
  return <div className="error-panel"><Alert>{resource.error.message}</Alert>
    <button className="button secondary small" onClick={resource.reload}>Try again</button>
  </div>
}

export function Pager({ page, more, onChange }) {
  if (page === 1 && !more) return null
  return <nav className="pager" aria-label="Pagination">
    <button className="button secondary small" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</button>
    <span>Page {page}</span>
    <button className="button secondary small" disabled={!more} onClick={() => onChange(page + 1)}>Next</button>
  </nav>
}

export function ImagePreview({ file, clear }) {
  const [preview, setPreview] = useState({ file: null, url: '' })
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])
  if (!file) return null
  return <div className="image-preview">
    {preview.file === file && <img src={preview.url} alt="Selected upload" />}
    <span>{file.name}</span><button className="button secondary small" type="button" onClick={clear}>Remove</button>
  </div>
}

export function acceptImage(file) {
  if (!file) return ''
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPEG, PNG, or WebP image.'
  if (file.size > 5 * 1024 * 1024) return 'Images must be 5 MB or smaller.'
  return ''
}
