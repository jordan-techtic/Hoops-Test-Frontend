export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error(
      'VITE_API_BASE_URL is not configured. Copy .env.example to .env and set the API base URL.',
    )
  }
  return raw.trim().replace(/\/$/, '')
}

export function getApiRoot(): string {
  return `${getApiBaseUrl()}/api`
}

export function isDesignPreview(): boolean {
  return import.meta.env.VITE_DESIGN_PREVIEW === 'true'
}