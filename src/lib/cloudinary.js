import { ApiError } from './api'

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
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
  let res
  try {
    res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body: fd })
  } catch {
    throw new ApiError({ code: 'NETWORK', message: 'Network error. Check your connection.' })
  }
  if (!res.ok) throw new ApiError({ status: res.status, code: 'UPLOAD_FAILED', message: 'Image upload failed. Please try again.' })
  const j = await res.json()
  return j.secure_url
}

export function imgUrl(url, w) {
  if (!url || !url.includes('/image/upload/')) return url
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${w}/`)
}
