export function isValidHostedUrl(value) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export function getInitials(name) {
  const cleaned = (name ?? '').trim()
  if (!cleaned) return '?'
  const parts = cleaned.split(/\s+/).slice(0, 2)
  return parts
    .map((p) => (p[0] ? p[0].toUpperCase() : ''))
    .join('')
}
