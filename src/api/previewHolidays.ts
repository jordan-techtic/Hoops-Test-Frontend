import { flattenFieldErrors, flattenRowErrors } from './errors'
import { ApiError } from './errors'
import type {
  HolidayCreateBody,
  HolidayImportResponse,
  HolidayImportRowError,
  HolidayPatchBody,
  HolidayRow,
  HolidaysListResponse,
} from './types'

const PAGE_SIZE = 6
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const holidaysSeed: HolidayRow[] = [
  { id: 1, name: "New Year's Day", start_date: '2026-01-01', end_date: '2026-01-01', status: true },
  { id: 2, name: 'Memorial Day', start_date: '2026-01-01', end_date: '2026-01-01', status: true },
  { id: 3, name: '4th of July', start_date: '2026-01-01', end_date: '2026-01-01', status: true },
  { id: 4, name: 'Labor Day', start_date: '2026-01-01', end_date: '2026-01-01', status: false },
  { id: 5, name: 'Christmas Day', start_date: '2026-01-01', end_date: '2026-01-01', status: false },
  { id: 6, name: 'Robert Taylor', start_date: '2026-01-01', end_date: '2026-01-01', status: true },
  { id: 7, name: "Valentine's Day", start_date: '2026-02-14', end_date: '2026-02-14', status: true },
  { id: 8, name: "Presidents' Day", start_date: '2026-02-16', end_date: '2026-02-16', status: true },
  { id: 9, name: 'Easter', start_date: '2026-04-05', end_date: '2026-04-05', status: true },
  { id: 10, name: "Mother's Day", start_date: '2026-05-10', end_date: '2026-05-10', status: true },
  { id: 11, name: "Father's Day", start_date: '2026-06-21', end_date: '2026-06-21', status: true },
  { id: 12, name: 'Juneteenth', start_date: '2026-06-19', end_date: '2026-06-19', status: true },
  { id: 13, name: 'Halloween', start_date: '2026-10-31', end_date: '2026-10-31', status: true },
  { id: 14, name: 'Veterans Day', start_date: '2026-11-11', end_date: '2026-11-11', status: true },
  { id: 15, name: 'Thanksgiving', start_date: '2026-11-26', end_date: '2026-11-26', status: true },
  { id: 16, name: 'Boxing Day', start_date: '2026-12-26', end_date: '2026-12-26', status: true },
  { id: 17, name: "New Year's Eve", start_date: '2026-12-31', end_date: '2026-12-31', status: true },
  { id: 18, name: "Indigenous Peoples' Day", start_date: '2026-10-12', end_date: '2026-10-12', status: true },
]

let mutableHolidays: HolidayRow[] = holidaysSeed.map((row) => ({ ...row }))
let nextHolidayId = 19

export function resetPreviewHolidays(): void {
  mutableHolidays = holidaysSeed.map((row) => ({ ...row }))
  nextHolidayId = 19
}

function throwFieldErrors(errors: Record<string, string[]>): never {
  throw new ApiError(400, flattenFieldErrors(errors), 'invalid', undefined, { fieldErrors: errors })
}

function throwRowErrors(rowErrors: HolidayImportRowError[]): never {
  throw new ApiError(400, flattenRowErrors(rowErrors), 'invalid', undefined, { rowErrors })
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function parseStatus(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') {
    return value
  }
  if (typeof value !== 'string') {
    return undefined
  }
  const normalized = value.trim().toLowerCase()
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false
  }
  return undefined
}

export function getPreviewHolidaysList(searchParams: URLSearchParams): HolidaysListResponse {
  const search = searchParams.get('search') ?? ''
  const pageRaw = searchParams.get('page') ?? '1'

  if (search.includes('\0')) {
    throw new Error('Invalid search.')
  }
  if (!/^[1-9][0-9]*$/.test(pageRaw)) {
    throw new Error('Invalid page')
  }
  const page = Number(pageRaw)
  const needle = search.trim().toLowerCase()
  const filtered = mutableHolidays.filter((holiday) =>
    needle ? holiday.name.toLowerCase().includes(needle) : true,
  )
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (page > totalPages && total > 0) {
    throw new Error('Page out of range.')
  }
  const start = (page - 1) * PAGE_SIZE
  return {
    results: filtered.slice(start, start + PAGE_SIZE).map((row) => ({ ...row })),
    page,
    page_size: PAGE_SIZE,
    total,
  }
}

export function previewCreateHoliday(body: HolidayCreateBody): HolidayRow {
  const errors: Record<string, string[]> = {}
  const name = body.name?.trim() ?? ''
  const startDate = body.start_date?.trim() ?? ''
  const endDate = body.end_date?.trim() ?? ''

  if (!name) {
    errors.name = ['This field may not be blank.']
  } else if (name.length > 255) {
    errors.name = ['Ensure this field has no more than 255 characters.']
  }
  if (!startDate) {
    errors.start_date = ['This field may not be blank.']
  } else if (!isValidIsoDate(startDate)) {
    errors.start_date = ['Enter a valid date.']
  }
  if (!endDate) {
    errors.end_date = ['This field may not be blank.']
  } else if (!isValidIsoDate(endDate)) {
    errors.end_date = ['Enter a valid date.']
  }
  if (!errors.start_date && !errors.end_date && endDate < startDate) {
    errors.end_date = ['End date cannot be earlier than the start date.']
  }
  if (Object.keys(errors).length > 0) {
    throwFieldErrors(errors)
  }

  const created: HolidayRow = {
    id: nextHolidayId,
    name,
    start_date: startDate,
    end_date: endDate,
    status: true,
  }
  nextHolidayId += 1
  mutableHolidays = [created, ...mutableHolidays]
  return { ...created }
}

export function previewPatchHoliday(holidayId: number, body: HolidayPatchBody): HolidayRow {
  const holiday = mutableHolidays.find((row) => row.id === holidayId)
  if (!holiday) {
    throw new ApiError(404, 'Holiday not found.', 'not_found')
  }

  const errors: Record<string, string[]> = {}
  const nextName = body.name !== undefined ? body.name.trim() : holiday.name
  const nextStart = body.start_date !== undefined ? body.start_date.trim() : holiday.start_date
  const nextEnd = body.end_date !== undefined ? body.end_date.trim() : holiday.end_date
  const nextStatus = body.status !== undefined ? body.status : holiday.status

  if (body.name !== undefined && !nextName) {
    errors.name = ['This field may not be blank.']
  } else if (nextName.length > 255) {
    errors.name = ['Ensure this field has no more than 255 characters.']
  }
  if (body.start_date !== undefined && !isValidIsoDate(nextStart)) {
    errors.start_date = ['Enter a valid date.']
  }
  if (body.end_date !== undefined && !isValidIsoDate(nextEnd)) {
    errors.end_date = ['Enter a valid date.']
  }
  if (typeof nextStatus !== 'boolean' && body.status !== undefined) {
    errors.status = ['Invalid status.']
  }
  if (!errors.start_date && !errors.end_date && nextEnd < nextStart) {
    errors.end_date = ['End date cannot be earlier than the start date.']
  }
  if (Object.keys(errors).length > 0) {
    throwFieldErrors(errors)
  }

  holiday.name = nextName
  holiday.start_date = nextStart
  holiday.end_date = nextEnd
  holiday.status = nextStatus
  return { ...holiday }
}

export function previewPatchHolidayStatus(
  holidayId: number,
  status: boolean,
): { id: number; status: boolean } {
  const holiday = mutableHolidays.find((row) => row.id === holidayId)
  if (!holiday) {
    throw new ApiError(404, 'Holiday not found.', 'not_found')
  }
  holiday.status = status
  return { id: holiday.id, status: holiday.status }
}

export function previewDeleteHoliday(holidayId: number): void {
  const index = mutableHolidays.findIndex((row) => row.id === holidayId)
  if (index === -1) {
    throw new ApiError(404, 'Holiday not found.', 'not_found')
  }
  mutableHolidays.splice(index, 1)
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current.trim())
  return cells
}

function parseCsvStatus(value: string): boolean | undefined {
  return parseStatus(value)
}

export async function previewImportHolidays(file: File): Promise<HolidayImportResponse> {
  const name = file.name.toLowerCase()
  if (!name.endsWith('.csv')) {
    throwFieldErrors({ file: ['Unsupported file. Upload a CSV file.'] })
  }

  const text = await file.text()
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== '')

  if (lines.length === 0) {
    throwFieldErrors({ file: ['The CSV file is empty.'] })
  }

  const header = parseCsvLine(lines[0] ?? '').map((cell) => cell.trim().toLowerCase())
  const required = ['name', 'start_date', 'end_date', 'status']
  const missing = required.filter((column) => !header.includes(column))
  if (missing.length > 0) {
    throwFieldErrors({
      file: [`CSV must include columns: name, start_date, end_date, status.`],
    })
  }

  const nameIndex = header.indexOf('name')
  const startIndex = header.indexOf('start_date')
  const endIndex = header.indexOf('end_date')
  const statusIndex = header.indexOf('status')
  const rowErrors: HolidayImportRowError[] = []
  const pending: HolidayRow[] = []
  const seenNames = new Set(mutableHolidays.map((row) => row.name.toLowerCase()))

  for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
    const rowNumber = lineIndex + 1
    const cells = parseCsvLine(lines[lineIndex] ?? '')
    const rowName = (cells[nameIndex] ?? '').trim()
    const startDate = (cells[startIndex] ?? '').trim()
    const endDate = (cells[endIndex] ?? '').trim()
    const statusRaw = (cells[statusIndex] ?? '').trim()
    const status = parseCsvStatus(statusRaw)

    if (!rowName) {
      rowErrors.push({ row: rowNumber, field: 'name', message: 'This field may not be blank.' })
      continue
    }
    if (seenNames.has(rowName.toLowerCase())) {
      rowErrors.push({ row: rowNumber, field: 'name', message: 'Duplicate holiday name.' })
      continue
    }
    if (!isValidIsoDate(startDate)) {
      rowErrors.push({ row: rowNumber, field: 'start_date', message: 'Enter a valid date (YYYY-MM-DD).' })
      continue
    }
    if (!isValidIsoDate(endDate)) {
      rowErrors.push({ row: rowNumber, field: 'end_date', message: 'Enter a valid date (YYYY-MM-DD).' })
      continue
    }
    if (endDate < startDate) {
      rowErrors.push({
        row: rowNumber,
        field: 'end_date',
        message: 'End date cannot be earlier than the start date.',
      })
      continue
    }
    if (status === undefined) {
      rowErrors.push({ row: rowNumber, field: 'status', message: 'Enter true or false.' })
      continue
    }

    seenNames.add(rowName.toLowerCase())
    pending.push({
      id: nextHolidayId + pending.length,
      name: rowName,
      start_date: startDate,
      end_date: endDate,
      status,
    })
  }

  if (rowErrors.length > 0) {
    throwRowErrors(rowErrors)
  }

  nextHolidayId += pending.length
  mutableHolidays = [...pending, ...mutableHolidays]
  return { imported_count: pending.length }
}
