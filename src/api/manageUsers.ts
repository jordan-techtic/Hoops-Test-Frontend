import { apiRequest } from './client'
import { ApiError } from './errors'
import type {
  ManageUsersListQuery,
  ManageUsersListResponse,
  UserInvitationResponse,
  UserStatusPatchBody,
  UserStatusPatchResponse,
} from './types'

export function buildManageUsersListPath(query: ManageUsersListQuery = {}): string {
  const params = new URLSearchParams()
  const search = query.search?.trim()
  if (search) {
    params.set('search', search)
  }
  if (query.role) {
    params.set('role', query.role)
  }
  if (query.status) {
    params.set('status', query.status)
  }
  if (query.page && query.page > 1) {
    params.set('page', String(query.page))
  }
  const queryString = params.toString()
  return queryString ? `/manage-users/users/?${queryString}` : '/manage-users/users/'
}

export async function fetchManageUsersList(
  query: ManageUsersListQuery = {},
  signal?: AbortSignal,
): Promise<ManageUsersListResponse> {
  return apiRequest<ManageUsersListResponse>(buildManageUsersListPath(query), {
    method: 'GET',
    signal,
  })
}

export async function submitUserInvitation(
  email: string,
  signal?: AbortSignal,
): Promise<UserInvitationResponse> {
  return apiRequest<UserInvitationResponse>('/manage-users/invitations/', {
    method: 'POST',
    body: { email: email.trim() },
    signal,
  })
}

export async function patchManageUserStatus(
  userId: number,
  body: UserStatusPatchBody,
  signal?: AbortSignal,
): Promise<UserStatusPatchResponse> {
  return apiRequest<UserStatusPatchResponse>(`/manage-users/users/${userId}/status/`, {
    method: 'PATCH',
    body,
    signal,
  })
}

export async function probeManageUsersAccess(signal?: AbortSignal): Promise<boolean> {
  try {
    await fetchManageUsersList({ page: 1 }, signal)
    return true
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 403) {
      return false
    }
    throw error
  }
}