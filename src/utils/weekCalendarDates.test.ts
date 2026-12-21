import { describe, expect, it } from 'vitest'
import {
  buildWeekDays,
  formatIsoDateOnly,
  spanColumnsInWeek,
  startOfWeekMonday,
} from './weekCalendarDates'

describe('weekCalendarDates', () => {
  it('starts weeks on Monday', () => {
    const wednesday = new Date(2026, 8, 9)
    const monday = startOfWeekMonday(wednesday)
    expect(monday.getDay()).toBe(1)
    expect(formatIsoDateOnly(monday)).toBe('2026-09-07')
  })

  it('builds seven consecutive days from Monday', () => {
    const monday = startOfWeekMonday(new Date(2026, 8, 10))
    const days = buildWeekDays(monday)
    expect(days).toHaveLength(7)
    expect(formatIsoDateOnly(days[0])).toBe('2026-09-07')
    expect(formatIsoDateOnly(days[6])).toBe('2026-09-13')
  })

  it('computes span columns for multi-day activities in a week', () => {
    const weekMonday = startOfWeekMonday(new Date(2026, 8, 9))
    const span = spanColumnsInWeek('2026-09-03', '2026-09-09', weekMonday)
    expect(span).toEqual({ startCol: 0, endCol: 2 })
  })
})