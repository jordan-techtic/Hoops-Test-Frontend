import { describe, expect, it } from 'vitest'
import { formatPasswordLastUpdated, formatRelativePast } from './relativeTime'

describe('formatRelativePast', () => {
  it('formats months ago', () => {
    const now = new Date('2025-12-18T12:00:00.000Z')
    expect(formatRelativePast('2025-08-18T12:00:00.000Z', now)).toBe('4 months ago')
  })
})

describe('formatPasswordLastUpdated', () => {
  it('prefixes the relative phrase', () => {
    const now = new Date('2025-12-18T12:00:00.000Z')
    expect(formatPasswordLastUpdated('2025-08-18T12:00:00.000Z', now)).toBe(
      'Last updated 4 months ago.',
    )
  })

  it('returns null when unknown', () => {
    expect(formatPasswordLastUpdated(null)).toBeNull()
  })
})