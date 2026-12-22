import type {
  ActivityTypeRow,
  ActivityTypesListResponse,
  ActivityTypeStatusPatchResponse,
  AuthStatusResponse,
  CategoriesListResponse,
  CategoryRow,
  CategoryStatusPatchResponse,
  HealthResponse,
  HolidayImportResponse,
  HolidayRow,
  HolidaysListResponse,
  HolidayStatusPatchResponse,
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

export const mockHolidaysList: HolidaysListResponse = {
  results: [
    {
      id: 1,
      name: "New Year's Day",
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: true,
    },
    {
      id: 2,
      name: 'Memorial Day',
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: true,
    },
    {
      id: 3,
      name: '4th of July',
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: true,
    },
    {
      id: 4,
      name: 'Labor Day',
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: false,
    },
    {
      id: 5,
      name: 'Christmas Day',
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: false,
    },
    {
      id: 6,
      name: 'Robert Taylor',
      start_date: '2026-01-01',
      end_date: '2026-01-01',
      status: true,
    },
  ],
  total: 18,
  page: 1,
  page_size: 6,
}

export const mockActivityTypesList: ActivityTypesListResponse = {
  results: [
    {
      id: 1,
      name: 'Blog post',
      description: 'Publish URL or outline',
      icon: 'e-learning',
      color: '#A21D35',
      category_id: 1,
      category: { id: 1, name: 'Promotions' },
      status: true,
      created_date: '2026-09-10T00:00:00Z',
    },
    {
      id: 2,
      name: 'Email send',
      description: 'Email subject or audience notes',
      icon: 'envelope',
      color: '#0083BA',
      category_id: 1,
      category: { id: 1, name: 'Promotions' },
      status: true,
      created_date: '2026-09-12T00:00:00Z',
    },
    {
      id: 3,
      name: 'Product focus',
      description: 'Product or offer notes',
      icon: 'document',
      color: '#2A9D8F',
      category_id: 2,
      category: { id: 2, name: 'Content' },
      status: false,
      created_date: '2026-09-14T00:00:00Z',
    },
    {
      id: 4,
      name: 'Seasonal focus',
      description: 'Season or campaign notes',
      icon: 'comment',
      color: '#F4A261',
      category_id: 3,
      category: { id: 3, name: 'Focuses' },
      status: true,
      created_date: '2026-09-15T00:00:00Z',
    },
    {
      id: 5,
      name: 'SMS send',
      description: 'SMS copy or audience notes',
      icon: 'megaphone',
      color: '#E76F51',
      category_id: 3,
      category: { id: 3, name: 'Focuses' },
      status: true,
      created_date: '2026-09-18T00:00:00Z',
    },
    {
      id: 6,
      name: 'Social post',
      description: 'Channel or creative notes',
      icon: 'gamepad',
      color: '#E76F51',
      category_id: 2,
      category: { id: 2, name: 'Content' },
      status: false,
      created_date: '2026-09-20T00:00:00Z',
    },
  ],
  total: 34,
  page: 1,
  page_size: 6,
}

export const mockCategoriesList: CategoriesListResponse = {
  results: [
    {
      id: 1,
      name: 'Promotions',
      description: 'Email, SMS, and other promotional sends',
      status: true,
      created_date: '2026-08-12T00:00:00Z',
    },
    {
      id: 2,
      name: 'Content',
      description: 'Blog posts, social posts, and other content',
      status: true,
      created_date: '2026-08-15T00:00:00Z',
    },
    {
      id: 3,
      name: 'Focuses',
      description: 'Product and seasonal campaign focuses',
      status: true,
      created_date: '2026-08-20T00:00:00Z',
    },
  ],
  total: 12,
  page: 1,
  page_size: 6,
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

    if (method === 'GET' && isHolidaysListPath(path)) {
      return jsonResponse(mockHolidaysList)
    }

    if (method === 'POST' && matchesApiPath(path, '/api/management/holidays')) {
      const created: HolidayRow = {
        id: 99,
        name: 'Founders Day',
        start_date: '2026-03-01',
        end_date: '2026-03-01',
        status: true,
      }
      return jsonResponse(created, 201)
    }

    if (method === 'POST' && matchesApiPath(path, '/api/management/holidays/import')) {
      const imported: HolidayImportResponse = { imported_count: 2 }
      return jsonResponse(imported)
    }

    if (method === 'PATCH' && /^\/api\/management\/holidays\/\d+\/status\/?$/.test(path)) {
      const holidayId = Number(path.split('/')[4])
      const statusBody: HolidayStatusPatchResponse = { id: holidayId, status: false }
      return jsonResponse(statusBody)
    }

    if (method === 'PATCH' && /^\/api\/management\/holidays\/\d+\/?$/.test(path)) {
      const holidayId = Number(path.split('/')[4])
      const updated: HolidayRow = {
        id: holidayId,
        name: "New Year's Day",
        start_date: '2026-01-01',
        end_date: '2026-01-01',
        status: true,
      }
      return jsonResponse(updated)
    }

    if (method === 'DELETE' && /^\/api\/management\/holidays\/\d+\/?$/.test(path)) {
      return new Response(null, { status: 204 })
    }

    if (method === 'GET' && isCategoriesListPath(path)) {
      return jsonResponse(mockCategoriesList)
    }

    if (method === 'POST' && matchesApiPath(path, '/api/management/categories')) {
      const created: CategoryRow = {
        id: 99,
        name: 'Wholesale',
        description: 'Trade communications',
        status: true,
        created_date: '2026-08-29T00:00:00Z',
      }
      return jsonResponse(created, 201)
    }

    if (method === 'PATCH' && /^\/api\/management\/categories\/\d+\/status\/?$/.test(path)) {
      const categoryId = Number(path.split('/')[4])
      const statusBody: CategoryStatusPatchResponse = { id: categoryId, status: false }
      return jsonResponse(statusBody)
    }

    if (method === 'PATCH' && /^\/api\/management\/categories\/\d+\/?$/.test(path)) {
      const categoryId = Number(path.split('/')[4])
      const updated: CategoryRow = {
        ...mockCategoriesList.results[0],
        id: categoryId,
        name: 'Promotions updated',
      }
      return jsonResponse(updated)
    }

    if (method === 'DELETE' && /^\/api\/management\/categories\/\d+\/?$/.test(path)) {
      return new Response(null, { status: 204 })
    }

    if (method === 'GET' && isActivityTypesListPath(path)) {
      return jsonResponse(mockActivityTypesList)
    }

    if (method === 'POST' && matchesApiPath(path, '/api/management/activity-types')) {
      const created: ActivityTypeRow = {
        id: 99,
        name: 'Q4 Product Launch Campaign',
        description: 'Launch notes',
        icon: 'e-learning',
        color: '#A01028',
        category_id: 1,
        category: { id: 1, name: 'Promotions' },
        status: true,
        created_date: '2026-09-22T00:00:00Z',
      }
      return jsonResponse(created, 201)
    }

    if (method === 'PATCH' && /^\/api\/management\/activity-types\/\d+\/status\/?$/.test(path)) {
      const activityId = Number(path.split('/')[4])
      const statusBody: ActivityTypeStatusPatchResponse = { id: activityId, status: false }
      return jsonResponse(statusBody)
    }

    if (method === 'PATCH' && /^\/api\/management\/activity-types\/\d+\/?$/.test(path)) {
      const activityId = Number(path.split('/')[4])
      const updated: ActivityTypeRow = {
        ...mockActivityTypesList.results[0],
        id: activityId,
        name: 'Blog post updated',
      }
      return jsonResponse(updated)
    }

    if (method === 'DELETE' && /^\/api\/management\/activity-types\/\d+\/?$/.test(path)) {
      return new Response(null, { status: 204 })
    }

    return jsonResponse({ detail: 'Not found.', code: 'not_found' }, 404)
  }
}

function matchesApiPath(pathname: string, expected: string): boolean {
  return pathname === expected || pathname === `${expected}/`
}

function isManageUsersListPath(pathname: string): boolean {
  return pathname === '/api/manage-users/users/' || pathname === '/api/manage-users/users'
}

function isHolidaysListPath(pathname: string): boolean {
  return pathname === '/api/management/holidays/' || pathname === '/api/management/holidays'
}

function isCategoriesListPath(pathname: string): boolean {
  return pathname === '/api/management/categories/' || pathname === '/api/management/categories'
}

function isActivityTypesListPath(pathname: string): boolean {
  return (
    pathname === '/api/management/activity-types/' || pathname === '/api/management/activity-types'
  )
}