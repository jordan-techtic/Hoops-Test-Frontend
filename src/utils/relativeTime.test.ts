import { describe, expect, it } from 'vitest'
import {
  formatPasswordLastUpdated,
  formatRelativePast,
  formatUserLastActive,
} from './relativeTime'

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

describe('formatUserLastActive', () => {
  const now = new Date('2025-12-18T12:00:00.000Z')

  it('formats minutes, hours, days, and weeks', () => {
    expect(formatUserLastActive('2025-12-18T11:58:00.000Z', now)).toBe('2 mins ago')
    expect(formatUserLastActive('2025-12-18T11:00:00.000Z', now)).toBe('1 hour ago')
    expect(formatUserLastActive('2025-12-17T12:00:00.000Z', now)).toBe('1 day ago')
    expect(formatUserLastActive('2025-12-11T12:00:00.000Z', now)).toBe('1 week ago')
  })

  it('returns an em dash when missing', () => {
    expect(formatUserLastActive(null)).toBe('—')
  })
})