import type {
  AuthStatusResponse,
  HealthResponse,
  ManageUsersListResponse,
  PasswordLastUpdatedResponse,
  ProfileResponse,
  TokenPairResponse,
  TokenRefreshResponse,
  UserInvitationResponse,
  UserStatusPatchResponse,
} from '../api/types'
import {
  mockCalendarActivitiesEmpty,
  mockCalendarActivityDetail,
} from './mockCalendarResponses'

export const mockHealthResponse: HealthResponse = {
  status: 'healthy',
  database: 'ok',
}

export const mockAuthStatus: AuthStatusResponse = {
  authenticated: true,
  user_id: 4,
  username: 'sam.rivera',
}

export const mockUserProfile: ProfileResponse = {
  first_name: 'Sam',
  last_name: 'Rivera',
  email: 'sam.rivera@calendarflow.io',
  phone: '+01 54545 45454',
  role: 'Senior Campaign Lead',
  bio: 'Pacific Northwest fruit enthusiast.',
  avatar_url: null,
  organization_access: [{ name: 'Enterprise Partner' }],
  updated_at: '2025-08-15T10:00:00.000Z',
}

export const mockPasswordLastUpdated: PasswordLastUpdatedResponse = {
  last_changed_at: '2025-08-18T12:00:00.000Z',
}

export const mockManageUsersList: ManageUsersListResponse = {
  results: [
    {
      id: 1,
      first_name: 'John',
      last_name: 'Doe',
      email: 'john.doe@company.com',
      role: 'Super Admin',
      status: 'active',
      last_active_at: '2025-08-18T11:00:00.000Z',
    },
    {
      id: 4,
      first_name: 'Emily',
      last_name: 'Watson',
      email: 'emily.w@company.com',
      role: 'Admin',
      status: 'inactive',
      last_active_at: '2025-08-15T09:00:00.000Z',
    },
  ],
  total: 2,
  page: 1,
  page_size: 6,
  filter_options: {
    roles: ['Super Admin', 'Admin'],
    statuses: ['active', 'inactive'],
  },
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function parseUrl(input: RequestInfo | URL): URL {
  if (input instanceof URL) {
    return input
  }
  if (typeof input === 'string') {
    return new URL(input)
  }
  return new URL(input.url)
}

export function createContractFetchMock(): typeof fetch {
  return async (input, init) => {
    const url = parseUrl(input)
    const path = url.pathname
    const method = (init?.method ?? 'GET').toUpperCase()

    if (path === '/api/health/' && method === 'GET') {
      return jsonResponse(mockHealthResponse)
    }

    if (path === '/api/auth/status/' && method === 'GET') {
      return jsonResponse(mockAuthStatus)
    }

    if (path === '/api/me/profile/' && method === 'GET') {
      return jsonResponse(mockUserProfile)
    }

    if (path === '/api/me/password/last-updated/' && method === 'GET') {
      return jsonResponse(mockPasswordLastUpdated)
    }

    if (path === '/api/me/password/' && method === 'POST') {
      const tokens: TokenPairResponse = {
        access: 'contract-new-access',
        refresh: 'contract-new-refresh',
      }
      return jsonResponse({ detail: 'Password changed.', ...tokens })
    }

    if (path === '/api/me/profile/' && method === 'PATCH') {
      return jsonResponse(mockUserProfile)
    }

    if (path === '/api/auth/token/' && method === 'POST') {
      const tokens: TokenPairResponse = {
        access: 'contract-access',
        refresh: 'contract-refresh',
      }
      return jsonResponse(tokens)
    }

    if (path === '/api/auth/token/refresh/' && method === 'POST') {
      const body: TokenRefreshResponse = { access: 'contract-refreshed-access' }
      return jsonResponse(body)
    }

    if (method === 'GET' && isManageUsersListPath(path)) {
      return jsonResponse(mockManageUsersList)
    }

    if (method === 'POST' && path === '/api/manage-users/invitations/') {
      const invitation: UserInvitationResponse = {
        id: 99,
        email: 'invited@company.com',
        access: 'team_member',
        status: 'submitted',
      }
      return jsonResponse(invitation, 201)
    }

    if (method === 'PATCH' && /^\/api\/manage-users\/users\/\d+\/status\/$/.test(path)) {
      const userId = Number(path.split('/')[4])
      const patchBody: UserStatusPatchResponse = { id: userId, status: 'inactive' }
      return jsonResponse(patchBody)
    }

    if (path.startsWith('/api/calendar/activities/') && method === 'GET') {
      const isActivityList =
        path === '/api/calendar/activities/' || url.searchParams.has('start')
      if (isActivityList) {
        return jsonResponse(mockCalendarActivitiesEmpty)
      }
      return jsonResponse(mockCalendarActivityDetail)
    }

    if (path.startsWith('/api/calendar/annotations/') && method === 'GET') {
      return jsonResponse({
        observances: [],
        overlays: [
          {
            id: 'ov1',
            label: 'World Cup',
            color: '#76AB55',
            start_date: '2026-01-01',
            end_date: '2026-12-31',
          },
        ],
      })
    }

    if (path.startsWith('/api/media/private/avatars/') && method === 'GET') {
      return new Response(null, { status: 404 })
    }

    return jsonResponse({ detail: 'Not found.', code: 'not_found' }, 404)
  }
}

function isManageUsersListPath(pathname: string): boolean {
  return pathname === '/api/manage-users/users/' || pathname === '/api/manage-users/users'
}