import { describe, expect, it } from 'vitest'
import {
  formatCurrencyAmount,
  formatIntegerCount,
  formatPercentValue,
} from './calendarFormat'

describe('calendarFormat', () => {
  it('formats counts with thousands separators', () => {
    expect(formatIntegerCount(24500)).toBe('24,500')
  })

  it('formats currency using ISO code', () => {
    expect(formatCurrencyAmount('6338.18', 'USD')).toBe('$6,338.18')
  })

  it('formats percent values', () => {
    expect(formatPercentValue('63.17', 'percent')).toBe('63.17%')
  })
})