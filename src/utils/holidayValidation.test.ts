import { describe, expect, it } from 'vitest'
import { formatHolidayDate, holidayFormSchema, isSupportedHolidayCsv } from './holidayValidation'

describe('holidayValidation', () => {
  it('accepts a named holiday with a valid date range', () => {
    const parsed = holidayFormSchema.safeParse({
      name: " New Year's Day ",
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: true,
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.name).toBe("New Year's Day")
    }
  })

  it('rejects a reversed date range', () => {
    const parsed = holidayFormSchema.safeParse({
      name: 'Festival',
      start_date: '2026-01-10',
      end_date: '2026-01-01',
      status: true,
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.issues.some((issue) => issue.message.includes('earlier'))).toBe(true)
    }
  })

  it('formats ISO dates like the Figma sample', () => {
    expect(formatHolidayDate('2026-01-01')).toBe('January 1, 2026')
  })

  it('accepts CSV files and rejects other types', () => {
    expect(isSupportedHolidayCsv(new File(['a'], 'holidays.csv', { type: 'text/csv' }))).toBe(true)
    expect(isSupportedHolidayCsv(new File(['a'], 'holidays.txt', { type: 'text/plain' }))).toBe(false)
  })
})
