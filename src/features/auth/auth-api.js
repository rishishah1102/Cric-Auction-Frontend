import { api } from '../../lib/api'

export function requestCode(email) {
  return api('/auth/otp/request', { method: 'POST', body: { email }, auth: false })
}

export function verifyCode(email, code) {
  return api('/auth/otp/verify', { method: 'POST', body: { email, code }, auth: false })
}
