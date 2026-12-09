export const formatPrice = (value) => `${new Intl.NumberFormat('fr-FR').format(value || 0)} FCFA`

export const normalizePhone = (value) => (value || '').replace(/\D/g, '')

export function unwrap(response) {
  return Array.isArray(response) ? response : (response?.data || response || [])
}

/**
 * Normalizes backend storage URLs so they resolve via Vite's `/storage` proxy
 * both locally and when accessed over LAN (e.g. from an Android device).
 */
export function mediaUrl(url) {
  if (!url) return ''
  return url.replace(/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/storage\/)/i, '$3')
}
