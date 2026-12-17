const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

/**
 * Resolves the Django API origin from VITE_API_BASE_URL (Vite exposes only VITE_* vars).
 */
export function getApiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL
  const base = typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : DEFAULT_API_BASE_URL
  return base.replace(/\/+$/, '')
}

export function getApiPrefix() {
  return `${getApiBaseUrl()}/api`
}