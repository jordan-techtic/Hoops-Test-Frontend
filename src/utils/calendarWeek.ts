/** Monday-based week helpers in local calendar time (date-only, no UTC shift). */

export function toIsoDateLocal(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDaysLocal(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + days)
  return next
}

export function startOfWeekMonday(date: Date): Date {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const weekday = local.getDay()
  const offset = weekday === 0 ? -6 : 1 - weekday
  return addDaysLocal(local, offset)
}

export function buildWeekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, index) => addDaysLocal(monday, index))
}

export function weekRangeFromMonday(monday: Date): { start: string; end: string; days: Date[] } {
  const days = buildWeekDays(monday)
  return {
    start: toIsoDateLocal(days[0]),
    end: toIsoDateLocal(days[6]),
    days,
  }
}

export function formatMonthYearLabel(monday: Date): string {
  const formatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
  return formatter.format(monday)
}

export function formatActivityRangeShort(startIso: string, endIso: string | null): string {
  const start = parseIsoDateLocal(startIso)
  const end = endIso ? parseIsoDateLocal(endIso) : start
  const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short' })
  if (toIsoDateLocal(start) === toIsoDateLocal(end)) {
    return monthFormatter.format(start)
  }
  const startMonth = monthFormatter.format(start)
  const endMonth = monthFormatter.format(end)
  if (startMonth === endMonth) {
    return `${startMonth} ${start.getDate()} - ${end.getDate()}`
  }
  return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}`
}

export function activityInclusiveEnd(endDate: string | null, startDate: string): string {
  return endDate ?? startDate
}

export function activityOverlapsRange(
  startDate: string,
  endDate: string | null,
  rangeStart: string,
  rangeEnd: string,
): boolean {
  const inclusiveEnd = activityInclusiveEnd(endDate, startDate)
  return startDate <= rangeEnd && inclusiveEnd >= rangeStart
}

export type WeekSpan = {
  startColumn: number
  endColumn: number
  spanStartIso: string
  spanEndIso: string
}

export function activityWeekSpan(
  startDate: string,
  endDate: string | null,
  weekDays: Date[],
): WeekSpan | null {
  const weekStart = toIsoDateLocal(weekDays[0])
  const weekEnd = toIsoDateLocal(weekDays[6])
  const inclusiveEnd = activityInclusiveEnd(endDate, startDate)
  if (!activityOverlapsRange(startDate, endDate, weekStart, weekEnd)) {
    return null
  }
  const spanStartIso = startDate > weekStart ? startDate : weekStart
  const spanEndIso = inclusiveEnd < weekEnd ? inclusiveEnd : weekEnd
  const startColumn = weekDays.findIndex((day) => toIsoDateLocal(day) === spanStartIso)
  const endColumn = weekDays.findIndex((day) => toIsoDateLocal(day) === spanEndIso)
  if (startColumn === -1 || endColumn === -1) {
    return null
  }
  return { startColumn, endColumn, spanStartIso, spanEndIso }
}

export function isMultiDayInWeek(span: WeekSpan): boolean {
  return span.endColumn > span.startColumn
}

export const WEEK_SPAN_LANE_ROW_HEIGHT = 40

export function assignWeekSpanLanes<T extends { span: WeekSpan }>(
  items: T[],
): Array<T & { lane: number }> {
  const sorted = [...items].sort((a, b) => {
    if (a.span.startColumn !== b.span.startColumn) {
      return a.span.startColumn - b.span.startColumn
    }
    return a.span.endColumn - b.span.endColumn
  })
  const laneEnds: number[] = []
  const placed: Array<T & { lane: number }> = []

  for (const item of sorted) {
    let lane = 0
    while (lane < laneEnds.length && item.span.startColumn <= laneEnds[lane]) {
      lane += 1
    }
    if (lane === laneEnds.length) {
      laneEnds.push(item.span.endColumn)
    } else {
      laneEnds[lane] = item.span.endColumn
    }
    placed.push({ ...item, lane })
  }

  return placed
}