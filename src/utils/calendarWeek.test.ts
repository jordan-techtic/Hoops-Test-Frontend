import { describe, expect, it } from 'vitest'
import {
  activityWeekSpan,
  formatMonthYearLabel,
  isMultiDayInWeek,
  parseIsoDateLocal,
  startOfWeekMonday,
  toIsoDateLocal,
  weekRangeFromMonday,
} from './calendarWeek'

describe('calendarWeek', () => {
  it('uses Monday as the first day of the week', () => {
    const wednesday = new Date(2026, 8, 3)
    const monday = startOfWeekMonday(wednesday)
    expect(monday.getDay()).toBe(1)
    expect(toIsoDateLocal(monday)).toBe('2026-08-31')
  })

  it('builds an inclusive Monday through Sunday range', () => {
    const monday = parseIsoDateLocal('2026-09-07')
    const range = weekRangeFromMonday(monday)
    expect(range.start).toBe('2026-09-07')
    expect(range.end).toBe('2026-09-13')
    expect(range.days).toHaveLength(7)
  })

  it('computes multi-day spans within a week', () => {
    const monday = parseIsoDateLocal('2026-09-01')
    const { days } = weekRangeFromMonday(monday)
    const span = activityWeekSpan('2026-09-03', '2026-09-09', days)
    expect(span).not.toBeNull()
    if (span) {
      expect(isMultiDayInWeek(span)).toBe(true)
      expect(span.startColumn).toBe(2)
      expect(span.endColumn).toBe(6)
    }
  })

  it('formats the month label from the week Monday', () => {
    const monday = parseIsoDateLocal('2026-09-01')
    expect(formatMonthYearLabel(monday)).toBe('September 2026')
  })
})