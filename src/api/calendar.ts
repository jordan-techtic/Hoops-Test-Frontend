import { apiRequest } from './client'
import type {
  CalendarActivitiesQuery,
  CalendarActivitiesResponse,
  CalendarActivityDetailResponse,
  CalendarAnnotationsQuery,
  CalendarAnnotationsResponse,
} from './types'

export function buildCalendarActivitiesPath(query: CalendarActivitiesQuery): string {
  const params = new URLSearchParams()
  params.set('start', query.start)
  params.set('end', query.end)
  if (query.activity_type) {
    params.set('activity_type', query.activity_type)
  }
  return `/calendar/activities/?${params.toString()}`
}

export async function fetchCalendarActivities(
  query: CalendarActivitiesQuery,
  signal?: AbortSignal,
): Promise<CalendarActivitiesResponse> {
  return apiRequest<CalendarActivitiesResponse>(buildCalendarActivitiesPath(query), {
    method: 'GET',
    signal,
  })
}

export function buildCalendarAnnotationsPath(query: CalendarAnnotationsQuery): string {
  const params = new URLSearchParams()
  params.set('start_date', query.start_date)
  params.set('end_date', query.end_date)
  return `/calendar/annotations/?${params.toString()}`
}

export async function fetchCalendarAnnotations(
  query: CalendarAnnotationsQuery,
  signal?: AbortSignal,
): Promise<CalendarAnnotationsResponse> {
  return apiRequest<CalendarAnnotationsResponse>(buildCalendarAnnotationsPath(query), {
    method: 'GET',
    signal,
  })
}

export function buildCalendarActivityDetailPath(activityId: string): string {
  const encoded = encodeURIComponent(activityId)
  return `/calendar/activities/${encoded}/`
}

export async function fetchCalendarActivityDetail(
  activityId: string,
  signal?: AbortSignal,
): Promise<CalendarActivityDetailResponse> {
  return apiRequest<CalendarActivityDetailResponse>(buildCalendarActivityDetailPath(activityId), {
    method: 'GET',
    signal,
  })
}