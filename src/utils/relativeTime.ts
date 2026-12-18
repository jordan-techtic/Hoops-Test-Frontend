const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MONTH = 30 * DAY
const YEAR = 365 * DAY

export function formatRelativePast(isoUtc: string, now: Date = new Date()): string {
  const then = new Date(isoUtc)
  if (Number.isNaN(then.getTime())) {
    return 'Recently'
  }

  const diffMs = now.getTime() - then.getTime()
  if (diffMs < MINUTE) {
    return 'Just now'
  }
  if (diffMs < HOUR) {
    const mins = Math.floor(diffMs / MINUTE)
    return `${mins} minute${mins === 1 ? '' : 's'} ago`
  }
  if (diffMs < DAY) {
    const hours = Math.floor(diffMs / HOUR)
    return `${hours} hour${hours === 1 ? '' : 's'} ago`
  }
  if (diffMs < MONTH) {
    const days = Math.floor(diffMs / DAY)
    return `${days} day${days === 1 ? '' : 's'} ago`
  }
  if (diffMs < YEAR) {
    const months = Math.floor(diffMs / MONTH)
    return `${months} month${months === 1 ? '' : 's'} ago`
  }
  const years = Math.floor(diffMs / YEAR)
  return `${years} year${years === 1 ? '' : 's'} ago`
}

export function formatPasswordLastUpdated(
  lastChangedAt: string | null,
  now: Date = new Date(),
): string | null {
  if (!lastChangedAt) {
    return null
  }
  return `Last updated ${formatRelativePast(lastChangedAt, now)}.`
}

export function formatProfileLastUpdated(
  updatedAt: string | null,
  now: Date = new Date(),
): string | null {
  if (!updatedAt) {
    return null
  }
  return `Profile updated ${formatRelativePast(updatedAt, now)}.`
}