import { describe, expect, it } from 'vitest'
import { buildMonthWeeks, formatIsoDateOnly, isLeapYear, yearDateRange } from './annualCalendarDates'

describe('annualCalendarDates', () => {
  it('builds february with 29 days in a leap year', () => {
    expect(isLeapYear(2024)).toBe(true)
    const weeks = buildMonthWeeks(2024, 1)
    const days = weeks.flatMap((week) => week.days)
    const febDays = days.filter((day) => day.getMonth() === 1 && day.getFullYear() === 2024)
    expect(febDays).toHaveLength(29)
  })

  it('returns inclusive calendar year bounds', () => {
    expect(yearDateRange(2026)).toEqual({ start: '2026-01-01', end: '2026-12-31' })
  })

  it('includes adjacent padding days in month weeks', () => {
    const weeks = buildMonthWeeks(2026, 8)
    const firstDay = weeks[0]?.days[0]
    expect(firstDay).toBeDefined()
    expect(formatIsoDateOnly(firstDay!)).toBe('2026-08-31')
  })
})