import { apiRequest, getAuthSessionGeneration } from './client'
import { writeTokens } from '../auth/tokenStorage'
import type {
  PasswordChangeBody,
  PasswordChangeResponse,
  PasswordLastUpdatedResponse,
  ProfilePatchBody,
  ProfileResponse,
} from './types'
import { resetRefreshQueue } from './client'

export async function fetchMyProfile(signal?: AbortSignal): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/me/profile/', { method: 'GET', signal })
}

export async function patchMyProfile(
  body: ProfilePatchBody,
  signal?: AbortSignal,
): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/me/profile/', { method: 'PATCH', body, signal })
}

export async function fetchPasswordLastUpdated(
  signal?: AbortSignal,
): Promise<PasswordLastUpdatedResponse> {
  return apiRequest<PasswordLastUpdatedResponse>('/me/password/last-updated/', {
    method: 'GET',
    signal,
  })
}

export async function changeMyPassword(body: PasswordChangeBody): Promise<PasswordChangeResponse> {
  const sessionAtStart = getAuthSessionGeneration()
  const data = await apiRequest<PasswordChangeResponse>('/me/password/', {
    method: 'POST',
    body,
    allowSuccessDespiteSessionChange: true,
  })
  if (sessionAtStart === getAuthSessionGeneration()) {
    writeTokens(data.access, data.refresh)
    resetRefreshQueue()
  }
  return data
}

export function resolveAvatarFetchUrl(avatarUrl: string): string {
  if (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
    return avatarUrl
  }
  return avatarUrl
}