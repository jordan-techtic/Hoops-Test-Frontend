import { apiRequest } from './client'
import type {
  ActivityTypeCreateBody,
  ActivityTypePatchBody,
  ActivityTypeRow,
  ActivityTypeStatusPatchBody,
  ActivityTypeStatusPatchResponse,
  ActivityTypesListQuery,
  ActivityTypesListResponse,
} from './types'

export function buildActivityTypesListPath(query: ActivityTypesListQuery = {}): string {
  const params = new URLSearchParams()
  const search = query.search?.trim()
  if (search) {
    params.set('search', search)
  }
  if (query.page && query.page > 1) {
    params.set('page', String(query.page))
  }
  const queryString = params.toString()
  return queryString ? `/management/activity-types/?${queryString}` : '/management/activity-types/'
}

export async function fetchActivityTypesList(
  query: ActivityTypesListQuery = {},
  signal?: AbortSignal,
): Promise<ActivityTypesListResponse> {
  return apiRequest<ActivityTypesListResponse>(buildActivityTypesListPath(query), {
    method: 'GET',
    signal,
  })
}

export async function createActivityType(
  body: ActivityTypeCreateBody,
  signal?: AbortSignal,
): Promise<ActivityTypeRow> {
  return apiRequest<ActivityTypeRow>('/management/activity-types/', {
    method: 'POST',
    body,
    signal,
  })
}

export async function patchActivityType(
  activityTypeId: number,
  body: ActivityTypePatchBody,
  signal?: AbortSignal,
): Promise<ActivityTypeRow> {
  return apiRequest<ActivityTypeRow>(`/management/activity-types/${activityTypeId}/`, {
    method: 'PATCH',
    body,
    signal,
  })
}

export async function patchActivityTypeStatus(
  activityTypeId: number,
  body: ActivityTypeStatusPatchBody,
  signal?: AbortSignal,
): Promise<ActivityTypeStatusPatchResponse> {
  return apiRequest<ActivityTypeStatusPatchResponse>(
    `/management/activity-types/${activityTypeId}/status/`,
    { method: 'PATCH', body, signal },
  )
}

export async function deleteActivityType(
  activityTypeId: number,
  signal?: AbortSignal,
): Promise<void> {
  await apiRequest<void>(`/management/activity-types/${activityTypeId}/`, {
    method: 'DELETE',
    signal,
  })
}
