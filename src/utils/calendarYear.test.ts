import { describe, expect, it } from 'vitest'
import {
  buildMonthGrid,
  buildYearMonthGrids,
  formatAnnualYearLabel,
  isLeapYear,
  yearBounds,
} from './calendarYear'

describe('calendarYear utils', () => {
  it('returns inclusive January–December bounds for a year', () => {
    expect(yearBounds(2026)).toEqual({ start: '2026-01-01', end: '2026-12-31' })
  })

  it('formats the annual toolbar label as the displayed calendar year', () => {
    expect(formatAnnualYearLabel(2026)).toBe('2026')
  })

  it('detects leap years', () => {
    expect(isLeapYear(2024)).toBe(true)
    expect(isLeapYear(2025)).toBe(false)
    expect(isLeapYear(1900)).toBe(false)
    expect(isLeapYear(2000)).toBe(true)
  })

  it('includes 29 days in February for a leap year', () => {
    const february = buildMonthGrid(2024, 1)
    const days = february.cells.filter((cell) => cell.day !== null).map((cell) => cell.day)
    expect(days).toContain(29)
    expect(days.at(-1)).toBe(29)
  })

  it('builds twelve month grids for a year', () => {
    expect(buildYearMonthGrids(2026)).toHaveLength(12)
  })
})