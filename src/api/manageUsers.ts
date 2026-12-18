import { apiRequest } from './client'
import type {
  ManageUserStatus,
  ManageUsersListResponse,
  UserInvitationResponse,
  UserStatusChangeResponse,
} from './types'

export type ListManageUsersParams = {
  search?: string
  role?: string
  status?: ManageUserStatus
  page?: number
}

function buildUsersQuery(params: ListManageUsersParams): string {
  const searchParams = new URLSearchParams()
  const trimmedSearch = params.search?.trim()
  if (trimmedSearch) {
    searchParams.set('search', trimmedSearch)
  }
  if (params.role) {
    searchParams.set('role', params.role)
  }
  if (params.status) {
    searchParams.set('status', params.status)
  }
  if (params.page && params.page > 1) {
    searchParams.set('page', String(params.page))
  }
  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

export async function listManageUsers(
  params: ListManageUsersParams = {},
  signal?: AbortSignal,
): Promise<ManageUsersListResponse> {
  const query = buildUsersQuery(params)
  const path = query ? `/manage-users/users/${query}` : '/manage-users/users/'
  return apiRequest<ManageUsersListResponse>(path, {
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
    body: { email },
    signal,
  })
}

export async function patchManageUserStatus(
  userId: number,
  status: ManageUserStatus,
  signal?: AbortSignal,
): Promise<UserStatusChangeResponse> {
  return apiRequest<UserStatusChangeResponse>(`/manage-users/users/${userId}/status/`, {
    method: 'PATCH',
    body: { status },
    signal,
  })
}

export function manageUserDisplayName(user: {
  first_name: string
  last_name: string
}): string {
  const full = `${user.first_name} ${user.last_name}`.trim()
  return full || 'Not available'
}

export function manageUserInitials(user: { first_name: string; last_name: string }): string {
  const fromName = `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.trim()
  return fromName ? fromName.toUpperCase() : '?'
}