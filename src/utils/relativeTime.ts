const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

export function formatRelativeTime(iso: string | null, now: Date = new Date()): string {
  if (!iso) {
    return 'Not available'
  }

  const value = Date.parse(iso)
  if (Number.isNaN(value)) {
    return 'Not available'
  }

  const diffMs = now.getTime() - value
  if (diffMs < 0) {
    return 'Just now'
  }

  if (diffMs < MINUTE_MS) {
    return 'Just now'
  }

  if (diffMs < HOUR_MS) {
    const minutes = Math.floor(diffMs / MINUTE_MS)
    return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  }

  if (diffMs < DAY_MS) {
    const hours = Math.floor(diffMs / HOUR_MS)
    return `${hours} hour${hours === 1 ? '' : 's'} ago`
  }

  const days = Math.floor(diffMs / DAY_MS)
  if (days < 30) {
    return `${days} day${days === 1 ? '' : 's'} ago`
  }

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value))
}