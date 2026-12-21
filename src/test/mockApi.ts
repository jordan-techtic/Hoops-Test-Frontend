import type {
  AuthStatusResponse,
  CalendarActivitiesResponse,
  CalendarActivityDetailResponse,
  CalendarAnnotationsResponse,
  HealthResponse,
  ManageUsersListResponse,
  PasswordLastUpdatedResponse,
  ProfileResponse,
} from '../api/types'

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
  role: 'Marketing Team Member',
  bio: 'Pacific Northwest fruit enthusiast.',
  avatar_url: null,
  organization_access: [{ name: 'Enterprise Partner' }],
  updated_at: '2025-08-15T10:00:00.000Z',
}

export const mockPasswordLastUpdated: PasswordLastUpdatedResponse = {
  last_changed_at: '2025-08-18T12:00:00.000Z',
}

export const mockCalendarActivities: CalendarActivitiesResponse = {
  count: 1,
  results: [
    {
      id: '550e8400-e29b-41d4-a716-446655440000',
      title: 'Harvest newsletter teaser',
      start_date: '2026-09-03',
      end_date: null,
      campaign_code: 'C3-M9-Y26',
      activity_type: 'content',
    },
  ],
}

export const mockCalendarAnnotations: CalendarAnnotationsResponse = {
  observances: [
    {
      id: 'obs-labor-day',
      name: 'Labor Day',
      date: '2026-09-07',
    },
  ],
  overlays: [
    {
      id: 'overlay-world-cup',
      label: 'World Cup',
      color: '#76AB55',
      start_date: '2026-09-01',
      end_date: '2026-09-30',
    },
  ],
}

export const mockCalendarActivityDetail: CalendarActivityDetailResponse = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Harvest newsletter teaser',
  start_date: '2026-09-03',
  end_date: '2026-09-09',
  campaign_code: 'C3-M9-Y26',
  activity_type: 'content',
  detail: {
    event: null,
    event_cover_url: null,
    description: null,
    ab_testing: null,
    disabled: null,
    active_subscribers: null,
    estimated_recipients: null,
    estimated_revenue: null,
    conversion_metric: null,
  },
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

const activityDetailPathPattern =
  /^\/api\/calendar\/activities\/[^/]+\/$/

export function createContractFetchMock(): typeof fetch {
  return async (input, init) => {
    const url = parseUrl(input)
    const path = url.pathname
    const method = (init?.method ?? 'GET').toUpperCase()

    if (path === '/api/health/' && method === 'GET') {
      return jsonResponse(mockHealthResponse)
    }

    if (path === '/api/auth/token/' && method === 'POST') {
      return jsonResponse({ access: 'mock-access', refresh: 'mock-refresh' })
    }

    if (path === '/api/auth/token/refresh/' && method === 'POST') {
      return jsonResponse({ access: 'mock-access-refreshed' })
    }

    if (path === '/api/auth/status/' && method === 'GET') {
      return jsonResponse(mockAuthStatus)
    }

    if (path === '/api/me/profile/' && method === 'GET') {
      return jsonResponse(mockUserProfile)
    }

    if (path === '/api/me/profile/' && method === 'PATCH') {
      return jsonResponse(mockUserProfile)
    }

    if (path === '/api/me/password/last-updated/' && method === 'GET') {
      return jsonResponse(mockPasswordLastUpdated)
    }

    if (path === '/api/manage-users/users/' && method === 'GET') {
      return jsonResponse(mockManageUsersList)
    }

    if (path === '/api/calendar/activities/' && method === 'GET') {
      return jsonResponse(mockCalendarActivities)
    }

    if (path === '/api/calendar/annotations/' && method === 'GET') {
      return jsonResponse(mockCalendarAnnotations)
    }

    if (activityDetailPathPattern.test(path) && method === 'GET') {
      return jsonResponse(mockCalendarActivityDetail)
    }

    if (path.startsWith('/api/media/private/avatars/') && method === 'GET') {
      return new Response(null, { status: 404 })
    }

    return jsonResponse({ detail: 'Not found.', code: 'not_found' }, 404)
  }
}