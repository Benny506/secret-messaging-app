import { useState } from 'react'
import { getInitials, isValidHostedUrl } from '../lib/url.js'

export default function Avatar({ name, url, size = 56, accent = false }) {
  const hosted = isValidHostedUrl(url)
  const [loadedUrl, setLoadedUrl] = useState(null)
  const [errorUrl, setErrorUrl] = useState(null)

  const showImage = hosted && errorUrl !== url
  const loading = hosted && loadedUrl !== url && errorUrl !== url

  return (
    <div
      className={`avatar ${accent ? 'accent' : ''} ${loading ? 'loading' : ''}`}
      style={{ width: size, height: size }}
      aria-label={`${name ?? 'User'} avatar`}
    >
      {showImage ? (
        <img src={url} alt="" draggable={false} onLoad={() => setLoadedUrl(url)} onError={() => setErrorUrl(url)} />
      ) : (
        <div className="avatarFallback" aria-hidden="true">
          {getInitials(name)}
        </div>
      )}
      {loading ? <div className="avatarShimmer" aria-hidden="true" /> : null}
    </div>
  )
}
