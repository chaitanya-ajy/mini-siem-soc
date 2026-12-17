import axios from 'axios'

// This is a public endpoint, never a secret. VITE_* is compiled into browser JS.
const origin = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '').replace(/\/api$/, '')
if (origin) {
  const parsed = new URL(origin)
  const local = import.meta.env.DEV && parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname)
  if ((parsed.protocol !== 'https:' && !local) || parsed.origin !== origin || parsed.username || parsed.password) {
    throw new Error('Invalid API origin; production requires an HTTPS origin')
  }
}
const api = axios.create({ baseURL: origin + '/api', withCredentials: false, timeout: 15000, allowAbsoluteUrls: false })
let accessToken = null
let expiry = null
export function clearSession() {
  accessToken = null
  clearTimeout(expiry)
}
export function setSession(token, seconds) {
  clearSession()
  accessToken = token
  expiry = setTimeout(() => {
    clearSession()
    window.dispatchEvent(new Event('session-expired'))
  }, seconds * 1000)
}
// Remove tokens left by the previous release. Current sessions stay only in memory.
try { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token') } catch { /* storage unavailable */ }
api.interceptors.request.use(config => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})
api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401 && err.config?.headers?.Authorization === `Bearer ${accessToken}`) {
      clearSession()
      window.dispatchEvent(new Event('session-expired'))
    }
    return Promise.reject(err)
  }
)
export default api
