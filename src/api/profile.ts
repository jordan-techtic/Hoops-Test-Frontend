import { apiFetchBlob, apiRequest } from './client'
import type {
  PasswordChangeRequest,
  PasswordChangeResponse,
  PasswordLastUpdatedResponse,
  UserProfile,
  UserProfileUpdate,
} from './types'

export async function getMyProfile(signal?: AbortSignal): Promise<UserProfile> {
  return apiRequest<UserProfile>('/me/profile/', { method: 'GET', signal })
}

export async function patchMyProfile(
  body: UserProfileUpdate,
  signal?: AbortSignal,
): Promise<UserProfile> {
  return apiRequest<UserProfile>('/me/profile/', { method: 'PATCH', body, signal })
}

export async function changeMyPassword(
  body: PasswordChangeRequest,
  signal?: AbortSignal,
): Promise<PasswordChangeResponse> {
  return apiRequest<PasswordChangeResponse>('/me/password/', { method: 'POST', body, signal })
}

export async function getPasswordLastUpdated(
  signal?: AbortSignal,
): Promise<PasswordLastUpdatedResponse> {
  return apiRequest<PasswordLastUpdatedResponse>('/me/password/last-updated/', {
    method: 'GET',
    signal,
  })
}

export async function fetchAuthenticatedImage(
  absoluteUrl: string,
  signal?: AbortSignal,
): Promise<Blob> {
  return apiFetchBlob(absoluteUrl, { signal })
}

export function profileDisplayName(profile: UserProfile): string {
  const full = `${profile.first_name} ${profile.last_name}`.trim()
  return full || 'Not available'
}