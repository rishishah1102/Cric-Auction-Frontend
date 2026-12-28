import { ApiError } from './api'

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
const UPLOAD_TIMEOUT_MS = 60_000
const MAX_BYTES = 5 * 1024 * 1024

export async function uploadImage(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new ApiError({ status: 400, code: 'INVALID_FILE', message: 'Please choose an image file.' })
  }
  if (file.size > MAX_BYTES) {
    throw new ApiError({ status: 400, code: 'FILE_TOO_LARGE', message: 'Image must be 5 MB or smaller.' })
  }
  if (!CLOUD || !PRESET) {
    throw new ApiError({ code: 'UPLOAD_NOT_CONFIGURED', message: 'Image upload is not configured.' })
  }
  const fd = new FormData()
  fd.append('file', file)
  fd.append('upload_preset', PRESET)
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort()
  }, UPLOAD_TIMEOUT_MS)
  const failed = () => new ApiError({ code: 'UPLOAD_FAILED', message: 'Image upload failed. Please try again.' })
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body: fd, signal: ctrl.signal })
    if (!res.ok) throw new ApiError({ status: res.status, code: 'UPLOAD_FAILED', message: 'Image upload failed. Please try again.' })
    const j = await res.json()
    if (typeof j?.secure_url !== 'string' || !j.secure_url) throw failed()
    return j.secure_url
  } catch (e) {
    if (e instanceof ApiError) throw e
    if (timedOut) throw new ApiError({ code: 'TIMEOUT', message: 'The upload timed out. Please try again.' })
    throw new ApiError({ code: 'NETWORK', message: 'Network error. Check your connection.' })
  } finally {
    clearTimeout(timer)
  }
}

// A photo's quarter-turn fix lives in its URL fragment ("…/i.jpg#rot=90"): the
// browser never sends it, the server stores it with the URL, and a new photo
// drops it. Some Cricbuzz headshots are stored sideways.
const ROT_RE = /#rot=(90|180|270)$/
export const photoRot = (url) => Number(ROT_RE.exec(url || '')?.[1] || 0)
export const rotStyle = (url) => { const d = photoRot(url); return d ? { rotate: `${d}deg` } : undefined }
export function withRot(url, deg) {
  const base = (url || '').replace(/#.*$/, '')
  const d = ((deg % 360) + 360) % 360
  return d ? `${base}#rot=${d}` : base
}

export function imgUrl(url, w) {
  if (!url || !url.includes('/image/upload/')) return url
  const t = w ? `f_auto,q_auto,w_${w}` : 'f_auto,q_auto'
  return url.replace('/image/upload/', `/image/upload/${t}/`)
}
