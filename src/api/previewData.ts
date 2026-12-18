import type {
  AuthStatusResponse,
  HealthResponse,
  PasswordChangeResponse,
  PasswordLastUpdatedResponse,
  ProfileResponse,
  TokenPairResponse,
  TokenRefreshResponse,
} from './types'

export const previewHealth: HealthResponse = {
  status: 'healthy',
  database: 'ok',
}

export const previewAuthStatus: AuthStatusResponse = {
  authenticated: true,
  user_id: 42,
  username: 'amy.morse@calendarflow.io',
}

export const previewTokens: TokenPairResponse = {
  access: 'preview-access-token',
  refresh: 'preview-refresh-token',
}

export const previewRefresh: TokenRefreshResponse = {
  access: 'preview-access-token-refreshed',
}

function fourMonthsAgoIso(): string {
  const date = new Date()
  date.setMonth(date.getMonth() - 4)
  return date.toISOString()
}

const previewProfileSeed: ProfileResponse = {
  first_name: 'Amy',
  last_name: 'Morse',
  email: 'amy.morse@calendarflow.io',
  phone: '+01 54545 45454',
  role: 'Senior Campaign Lead',
  bio: '',
  avatar_url: null,
  organization_access: [{ name: 'Enterprise Partner' }],
  updated_at: fourMonthsAgoIso(),
}

let mutablePreviewProfile: ProfileResponse = { ...previewProfileSeed }

export function getPreviewProfile(): ProfileResponse {
  return { ...mutablePreviewProfile, organization_access: [...mutablePreviewProfile.organization_access] }
}

export function resetPreviewProfile(): void {
  mutablePreviewProfile = { ...previewProfileSeed, organization_access: [...previewProfileSeed.organization_access] }
}

export function applyPreviewProfilePatch(patch: Partial<ProfileResponse>): ProfileResponse {
  mutablePreviewProfile = {
    ...mutablePreviewProfile,
    ...patch,
    organization_access: patch.organization_access ?? mutablePreviewProfile.organization_access,
    updated_at: new Date().toISOString(),
  }
  return getPreviewProfile()
}

export const previewPasswordLastUpdated: PasswordLastUpdatedResponse = {
  last_changed_at: fourMonthsAgoIso(),
}

let previewPasswordChangedAt = previewPasswordLastUpdated.last_changed_at

export function getPreviewPasswordLastUpdated(): PasswordLastUpdatedResponse {
  return { last_changed_at: previewPasswordChangedAt }
}

export function resetPreviewPasswordMetadata(): void {
  previewPasswordChangedAt = previewPasswordLastUpdated.last_changed_at
}

export function previewPasswordChangeSuccess(): PasswordChangeResponse {
  previewPasswordChangedAt = new Date().toISOString()
  return {
    detail: 'Password changed.',
    access: 'preview-access-token',
    refresh: 'preview-refresh-token',
  }
}

export const PREVIEW_AVATAR_SRC = '/assets/my-profile/avatar-amy.png'