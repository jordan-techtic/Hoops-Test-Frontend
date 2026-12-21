import {
  addDays,
  formatIsoDateOnly,
  parseIsoDateOnly,
  startOfWeekMonday,
} from './weekCalendarDates'

export function getDefaultDisplayYear(isPreview: boolean, now = new Date()): number {
  if (isPreview) {
    return 2026
  }
  return now.getFullYear()
}

export function formatAnnualYearLabel(year: number): string {
  return `${year - 1}-${year}`
}

export function yearDateRange(year: number): { start: string; end: string } {
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
  }
}

export type MonthWeek = {
  days: Date[]
}

export function buildMonthWeeks(year: number, monthIndex: number): MonthWeek[] {
  const weeks: MonthWeek[] = []
  let weekStart = startOfWeekMonday(new Date(year, monthIndex, 1))

  for (let guard = 0; guard < 6; guard += 1) {
    const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
    const includesCurrentMonth = days.some(
      (day) => day.getFullYear() === year && day.getMonth() === monthIndex,
    )

    if (includesCurrentMonth) {
      weeks.push({ days })
    } else if (weeks.length > 0) {
      break
    }

    weekStart = addDays(weekStart, 7)
    const lastDay = days[6]
    if (
      lastDay.getFullYear() > year ||
      (lastDay.getFullYear() === year && lastDay.getMonth() > monthIndex)
    ) {
      if (weeks.length > 0) {
        break
      }
    }
  }

  return weeks
}

export function isDayInMonth(day: Date, year: number, monthIndex: number): boolean {
  return day.getFullYear() === year && day.getMonth() === monthIndex
}

export function monthDividerLabel(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    new Date(year, monthIndex, 1),
  )
}

export function formatDisplayDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(parseIsoDateOnly(iso))
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export { formatIsoDateOnly }