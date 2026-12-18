import type {
  AuthStatusResponse,
  HealthResponse,
  ManageUsersListResponse,
  PasswordLastUpdatedResponse,
  UserProfile,
} from '../api/types'

const API_ORIGIN = 'http://127.0.0.1:8000'

export const mockHealthResponse: HealthResponse = {
  status: 'healthy',
  database: 'ok',
}

export const mockAuthStatus: AuthStatusResponse = {
  authenticated: true,
  user_id: 4,
  username: 'sam.rivera',
}

export const mockUserProfile: UserProfile = {
  first_name: 'Sam',
  last_name: 'Rivera',
  email: 'sam@example.com',
  phone: '555-0100',
  role: 'Team member',
  bio: 'Pacific Northwest fruit enthusiast.',
  avatar_url: null,
  organization_access: [{ name: 'Chukar Cherries HQ' }],
  updated_at: '2026-01-10T08:00:00.000Z',
}

export const mockPasswordLastUpdated: PasswordLastUpdatedResponse = {
  last_changed_at: '2026-01-01T00:00:00.000Z',
}

export const mockManageUsersList: ManageUsersListResponse = {
  results: [
    {
      id: 10,
      first_name: 'Jamie',
      last_name: 'Nguyen',
      email: 'jamie@example.com',
      role: 'Team member',
      status: 'active',
      last_active_at: '2026-01-15T10:00:00.000Z',
    },
  ],
  total: 1,
  page: 1,
  page_size: 20,
  filter_options: {
    roles: ['Manager', 'Team member'],
    statuses: ['active', 'inactive'],
  },
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/**
 * Fetch handler that returns payloads matching the Django API contract.
 */
export function createContractFetchHandler(
  options: { authenticated?: boolean } = {},
): typeof fetch {
  const authenticated = options.authenticated ?? true

  return ((input: RequestInfo, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.url
    const method = init?.method ?? 'GET'

    if (url === `${API_ORIGIN}/api/health/` && method === 'GET') {
      return Promise.resolve(jsonResponse(mockHealthResponse))
    }

    if (url.endsWith('/api/auth/token/') && method === 'POST') {
      return Promise.resolve(
        jsonResponse({ access: 'mock-access', refresh: 'mock-refresh' }),
      )
    }

    if (url.endsWith('/api/auth/status/') && method === 'GET') {
      if (!authenticated) {
        return Promise.resolve(
          jsonResponse({ detail: 'Authentication credentials were not provided.', code: 'not_authenticated' }, 401),
        )
      }
      return Promise.resolve(jsonResponse(mockAuthStatus))
    }

    if (url.endsWith('/api/me/profile/') && method === 'GET') {
      return Promise.resolve(jsonResponse(mockUserProfile))
    }

    if (url.endsWith('/api/me/password/last-updated/') && method === 'GET') {
      return Promise.resolve(jsonResponse(mockPasswordLastUpdated))
    }

    if (url.includes('/api/manage-users/users/') && method === 'GET') {
      return Promise.resolve(jsonResponse(mockManageUsersList))
    }

    return Promise.resolve(
      jsonResponse({ detail: 'Not found.', code: 'not_found' }, 404),
    )
  }) as typeof fetch
}