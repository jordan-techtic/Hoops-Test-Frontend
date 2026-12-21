const MS_PER_DAY = 24 * 60 * 60 * 1000

export function parseIsoDateOnly(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatIsoDateOnly(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function startOfWeekMonday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = copy.getDay()
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  return copy
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  copy.setDate(copy.getDate() + days)
  return copy
}

export function daysBetweenInclusive(start: Date, end: Date): number {
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.floor((utcEnd - utcStart) / MS_PER_DAY) + 1
}

export function buildWeekDays(weekMonday: Date): Date[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekMonday, index))
}

export function formatMonthYearLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date)
}

export function formatShortMonthDay(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date)
}

export function formatOverlayRange(startIso: string, endIso: string): string {
  const start = parseIsoDateOnly(startIso)
  const end = parseIsoDateOnly(endIso)
  const startMonth = start.toLocaleString('en-US', { month: 'short' })
  const endMonth = end.toLocaleString('en-US', { month: 'short' })
  if (startMonth === endMonth) {
    return `${startMonth} ${start.getDate()} - ${end.getDate()}`
  }
  return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}`
}

export function activityEndDate(startIso: string, endIso: string | null): Date {
  return endIso ? parseIsoDateOnly(endIso) : parseIsoDateOnly(startIso)
}

export function activityOverlapsRange(
  activityStartIso: string,
  activityEndIso: string | null,
  rangeStartIso: string,
  rangeEndIso: string,
): boolean {
  const activityStart = parseIsoDateOnly(activityStartIso)
  const activityEnd = activityEndDate(activityStartIso, activityEndIso)
  const rangeStart = parseIsoDateOnly(rangeStartIso)
  const rangeEnd = parseIsoDateOnly(rangeEndIso)
  return activityStart <= rangeEnd && activityEnd >= rangeStart
}

export function activityOverlapsDay(
  activityStartIso: string,
  activityEndIso: string | null,
  dayIso: string,
): boolean {
  return activityOverlapsRange(activityStartIso, activityEndIso, dayIso, dayIso)
}

export function spanColumnsInWeek(
  activityStartIso: string,
  activityEndIso: string | null,
  weekMonday: Date,
): { startCol: number; endCol: number } | null {
  const weekDays = buildWeekDays(weekMonday)
  const weekStart = weekDays[0]
  const weekEnd = weekDays[6]
  const activityStart = parseIsoDateOnly(activityStartIso)
  const activityEnd = activityEndDate(activityStartIso, activityEndIso)
  if (activityEnd.getTime() === activityStart.getTime()) {
    return null
  }
  if (activityEnd < weekStart || activityStart > weekEnd) {
    return null
  }
  const visibleStart = activityStart < weekStart ? weekStart : activityStart
  const visibleEnd = activityEnd > weekEnd ? weekEnd : activityEnd
  const startCol = Math.round(
    (visibleStart.getTime() - weekStart.getTime()) / MS_PER_DAY,
  )
  const endCol = Math.round((visibleEnd.getTime() - weekStart.getTime()) / MS_PER_DAY)
  return { startCol, endCol }
}

export function getDefaultWeekMonday(isPreview: boolean): Date {
  if (isPreview) {
    return startOfWeekMonday(parseIsoDateOnly('2026-09-07'))
  }
  return startOfWeekMonday(new Date())
}

export function isToday(date: Date, now = new Date()): boolean {
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}