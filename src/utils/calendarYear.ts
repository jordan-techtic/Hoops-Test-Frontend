import {
  activityInclusiveEnd,
  activityOverlapsRange,
  parseIsoDateLocal,
  toIsoDateLocal,
} from './calendarWeek'
import type { CalendarActivity } from '../api/types'

export const WEEKDAY_LABELS_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export function yearBounds(year: number): { start: string; end: string } {
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
  }
}

export function formatAnnualYearLabel(year: number): string {
  return `${year - 1}-${year}`
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function daysInMonth(year: number, monthIndex: number): number {
  if (monthIndex === 1 && isLeapYear(year)) {
    return 29
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][monthIndex] ?? 30
}

export type MonthGrid = {
  year: number
  monthIndex: number
  monthLabel: string
  cells: Array<{ iso: string | null; day: number | null }>
}

export function buildMonthGrid(year: number, monthIndex: number): MonthGrid {
  const formatter = new Intl.DateTimeFormat('en-US', { month: 'long' })
  const monthLabel = formatter.format(new Date(year, monthIndex, 1))
  const totalDays = daysInMonth(year, monthIndex)
  const firstWeekday = new Date(year, monthIndex, 1).getDay()
  const mondayOffset = firstWeekday === 0 ? 6 : firstWeekday - 1
  const cells: MonthGrid['cells'] = []

  for (let i = 0; i < mondayOffset; i += 1) {
    cells.push({ iso: null, day: null })
  }
  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(year, monthIndex, day)
    cells.push({ iso: toIsoDateLocal(date), day })
  }
  while (cells.length % 7 !== 0) {
    cells.push({ iso: null, day: null })
  }

  return { year, monthIndex, monthLabel, cells }
}

export function buildYearMonthGrids(year: number): MonthGrid[] {
  return Array.from({ length: 12 }, (_, monthIndex) => buildMonthGrid(year, monthIndex))
}

export function activitiesForDate(
  activities: CalendarActivity[],
  iso: string,
): CalendarActivity[] {
  return activities.filter((activity) =>
    activityOverlapsRange(activity.start_date, activity.end_date, iso, iso),
  )
}

export function formatActivityDateRange(startIso: string, endIso: string | null): string {
  const start = parseIsoDateLocal(startIso)
  const end = endIso ? parseIsoDateLocal(endIso) : start
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
  const inclusiveEnd = activityInclusiveEnd(endIso, startIso)
  if (startIso === inclusiveEnd) {
    return monthDay.format(start)
  }
  return `${monthDay.format(start)} - ${monthDay.format(end)}`
}