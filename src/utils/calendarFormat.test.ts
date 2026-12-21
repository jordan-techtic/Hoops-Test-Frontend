import { describe, expect, it } from 'vitest'
import {
  formatCurrencyAmount,
  formatDisplayDate,
  formatIntegerCount,
  formatPercentMetric,
} from './calendarFormat'

describe('calendarFormat utils', () => {
  it('formats integer counts with grouping', () => {
    expect(formatIntegerCount(24500)).toBe('24,500')
  })

  it('formats currency using the returned ISO code', () => {
    expect(formatCurrencyAmount('6338.18', 'USD')).toBe('$6,338.18')
  })

  it('formats conversion metrics as percentages', () => {
    expect(formatPercentMetric('63.17')).toBe('63.17%')
  })

  it('formats display dates from ISO strings', () => {
    expect(formatDisplayDate('2026-09-09')).toMatch(/September 9, 2026/)
  })
})