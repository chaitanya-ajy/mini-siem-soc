// Input sanitization helpers for user-entered form values and query filters.

const CONTROL_CHARS_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g
const ANGLE_BRACKETS_RE = /[<>]/g

/**
 * Strip control characters, angle brackets, and trim text to a safe max length.
 */
export function sanitizeText(value, maxLength = 500) {
  if (typeof value !== 'string') return ''
  return value
    .replace(CONTROL_CHARS_RE, '')
    .replace(ANGLE_BRACKETS_RE, '')
    .trim()
    .slice(0, maxLength)
}

/**
 * Sanitize an IP address filter string (IPv4/IPv6 characters only).
 */
export function sanitizeIpFilter(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/[^0-9a-fA-F:.]/g, '').slice(0, 45)
}
