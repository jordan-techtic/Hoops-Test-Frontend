import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from './relativeTime'

describe('formatRelativeTime', () => {
  const now = new Date('2026-01-15T12:00:00.000Z')

  it('returns not available for null and invalid values', () => {
    expect(formatRelativeTime(null, now)).toBe('Not available')
    expect(formatRelativeTime('invalid', now)).toBe('Not available')
  })

  it('returns relative minutes and hours', () => {
    expect(formatRelativeTime('2026-01-15T11:30:00.000Z', now)).toBe('30 minutes ago')
    expect(formatRelativeTime('2026-01-15T09:00:00.000Z', now)).toBe('3 hours ago')
  })
})