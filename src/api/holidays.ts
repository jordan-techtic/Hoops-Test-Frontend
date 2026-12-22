import { apiRequest } from './client'
import type {
  HolidayCreateBody,
  HolidayImportResponse,
  HolidayPatchBody,
  HolidayRow,
  HolidayStatusPatchBody,
  HolidayStatusPatchResponse,
  HolidaysListQuery,
  HolidaysListResponse,
} from './types'

export function buildHolidaysListPath(query: HolidaysListQuery = {}): string {
  const params = new URLSearchParams()
  const search = query.search?.trim()
  if (search) {
    params.set('search', search)
  }
  if (query.page && query.page > 1) {
    params.set('page', String(query.page))
  }
  const queryString = params.toString()
  return queryString ? `/management/holidays/?${queryString}` : '/management/holidays/'
}

export async function fetchHolidaysList(
  query: HolidaysListQuery = {},
  signal?: AbortSignal,
): Promise<HolidaysListResponse> {
  return apiRequest<HolidaysListResponse>(buildHolidaysListPath(query), {
    method: 'GET',
    signal,
  })
}

export async function createHoliday(
  body: HolidayCreateBody,
  signal?: AbortSignal,
): Promise<HolidayRow> {
  return apiRequest<HolidayRow>('/management/holidays/', {
    method: 'POST',
    body,
    signal,
  })
}

export async function patchHoliday(
  holidayId: number,
  body: HolidayPatchBody,
  signal?: AbortSignal,
): Promise<HolidayRow> {
  return apiRequest<HolidayRow>(`/management/holidays/${holidayId}/`, {
    method: 'PATCH',
    body,
    signal,
  })
}

export async function patchHolidayStatus(
  holidayId: number,
  body: HolidayStatusPatchBody,
  signal?: AbortSignal,
): Promise<HolidayStatusPatchResponse> {
  return apiRequest<HolidayStatusPatchResponse>(`/management/holidays/${holidayId}/status/`, {
    method: 'PATCH',
    body,
    signal,
  })
}

export async function deleteHoliday(holidayId: number, signal?: AbortSignal): Promise<void> {
  await apiRequest<void>(`/management/holidays/${holidayId}/`, {
    method: 'DELETE',
    signal,
  })
}

export async function importHolidaysCsv(
  file: File,
  signal?: AbortSignal,
): Promise<HolidayImportResponse> {
  const body = new FormData()
  body.append('file', file)
  return apiRequest<HolidayImportResponse>('/management/holidays/import/', {
    method: 'POST',
    body,
    signal,
  })
}
