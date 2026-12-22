import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import { logoutLocal, apiRequest, loginWithPassword } from '../api/client'
import {
  fetchCalendarActivities,
  fetchCalendarActivityDetail,
  fetchCalendarAnnotations,
} from '../api/calendar'
import { fetchHealth } from '../api/health'
import {
  fetchManageUsersList,
  patchManageUserStatus,
  submitUserInvitation,
} from '../api/manageUsers'
import {
  createHoliday,
  deleteHoliday,
  fetchHolidaysList,
  importHolidaysCsv,
  patchHoliday,
  patchHolidayStatus,
} from '../api/holidays'
import {
  createActivityType,
  deleteActivityType,
  fetchActivityTypesList,
  patchActivityType,
  patchActivityTypeStatus,
} from '../api/activityTypes'
import {
  createCategory,
  deleteCategory,
  fetchCategoriesList,
  patchCategory,
  patchCategoryStatus,
} from '../api/categories'
import {
  changeMyPassword,
  fetchMyProfile,
  fetchPasswordLastUpdated,
  patchMyProfile,
} from '../api/profile'
import { createContractFetchMock } from './mockApi'

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
  getApiBaseUrl: () => 'http://127.0.0.1:8000',
  getApiRoot: () => 'http://127.0.0.1:8000/api',
}))

const API = 'http://127.0.0.1:8000/api'

function lastFetchCall() {
  const calls = vi.mocked(fetch).mock.calls
  return calls[calls.length - 1]
}

describe('frontend API contract wiring', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(createContractFetchMock()))
    logoutLocal()
    writeTokens('contract-access-token', 'contract-refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('GET /health/ without auth', async () => {
    await fetchHealth()
    expect(lastFetchCall()?.[0]).toBe(`${API}/health/`)
    expect(lastFetchCall()?.[1]).toMatchObject({ method: 'GET' })
    expect(lastFetchCall()?.[1]?.headers).not.toHaveProperty('Authorization')
  })

  it('POST /auth/token/ with credentials and no Bearer', async () => {
    logoutLocal()
    await loginWithPassword('marketing.user', 'secret')
    expect(lastFetchCall()?.[0]).toBe(`${API}/auth/token/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ username: 'marketing.user', password: 'secret' }),
    })
    const headers = lastFetchCall()?.[1]?.headers as Record<string, string>
    expect(headers.Authorization).toBeUndefined()
  })

  it('GET /auth/status/ with Bearer', async () => {
    await apiRequest('/auth/status/', { method: 'GET' })
    expect(lastFetchCall()?.[0]).toBe(`${API}/auth/status/`)
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /me/profile/ with Bearer', async () => {
    await fetchMyProfile()
    expect(lastFetchCall()?.[0]).toBe(`${API}/me/profile/`)
  })

  it('PATCH /me/profile/ with JSON body', async () => {
    await patchMyProfile({ first_name: 'Sam' })
    expect(lastFetchCall()?.[0]).toBe(`${API}/me/profile/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ first_name: 'Sam' }),
    })
    expect(JSON.parse(String(lastFetchCall()?.[1]?.body))).not.toHaveProperty('role')
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /me/password/last-updated/', async () => {
    await fetchPasswordLastUpdated()
    expect(lastFetchCall()?.[0]).toBe(`${API}/me/password/last-updated/`)
  })

  it('POST /me/password/ with change payload', async () => {
    await changeMyPassword({
      current_password: 'old',
      new_password: 'NewValidPass1!',
      confirm_password: 'NewValidPass1!',
    })
    expect(lastFetchCall()?.[0]).toBe(`${API}/me/password/`)
    expect(lastFetchCall()?.[1]).toMatchObject({ method: 'POST' })
  })

  it('GET /manage-users/users/ defaults to page 1 without a query string', async () => {
    await fetchManageUsersList()
    expect(lastFetchCall()?.[0]).toBe(`${API}/manage-users/users/`)
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /manage-users/users/ with optional query params', async () => {
    await fetchManageUsersList({ search: 'Jane', role: 'Admin', status: 'active', page: 2 })
    expect(lastFetchCall()?.[0]).toBe(
      `${API}/manage-users/users/?search=Jane&role=Admin&status=active&page=2`,
    )
  })

  it('POST /manage-users/invitations/', async () => {
    await submitUserInvitation('new@company.com')
    expect(lastFetchCall()?.[0]).toBe(`${API}/manage-users/invitations/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ email: 'new@company.com' }),
    })
  })

  it('PATCH /manage-users/users/{id}/status/', async () => {
    await patchManageUserStatus(12, { status: 'inactive' })
    expect(lastFetchCall()?.[0]).toBe(`${API}/manage-users/users/12/status/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ status: 'inactive' }),
    })
  })

  it('GET /calendar/activities/?start=&end= inclusive range', async () => {
    await fetchCalendarActivities({ start: '2026-01-01', end: '2026-12-31' })
    expect(lastFetchCall()?.[0]).toBe(
      `${API}/calendar/activities/?start=2026-01-01&end=2026-12-31`,
    )
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /calendar/activities/?activity_type=content', async () => {
    await fetchCalendarActivities({
      start: '2026-09-01',
      end: '2026-09-30',
      activity_type: 'content',
    })
    expect(lastFetchCall()?.[0]).toBe(
      `${API}/calendar/activities/?start=2026-09-01&end=2026-09-30&activity_type=content`,
    )
  })

  it('GET /calendar/activities/{id}/', async () => {
    await fetchCalendarActivityDetail('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee')
    expect(lastFetchCall()?.[0]).toBe(
      `${API}/calendar/activities/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/`,
    )
  })

  it('GET /calendar/annotations/?start_date=&end_date=', async () => {
    await fetchCalendarAnnotations({ start_date: '2026-01-01', end_date: '2026-12-31' })
    expect(lastFetchCall()?.[0]).toBe(
      `${API}/calendar/annotations/?start_date=2026-01-01&end_date=2026-12-31`,
    )
  })

  it('GET /management/holidays/ defaults to page 1 without a query string', async () => {
    await fetchHolidaysList()
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/`)
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /management/holidays/ with optional query params', async () => {
    await fetchHolidaysList({ search: 'Labor', page: 2 })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/?search=Labor&page=2`)
  })

  it('POST /management/holidays/ with name and dates', async () => {
    await createHoliday({
      name: 'Founders Day',
      start_date: '2026-03-01',
      end_date: '2026-03-01',
    })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({
        name: 'Founders Day',
        start_date: '2026-03-01',
        end_date: '2026-03-01',
      }),
    })
  })

  it('PATCH /management/holidays/{id}/', async () => {
    await patchHoliday(1, { name: "New Year's Day", status: false })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/1/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ name: "New Year's Day", status: false }),
    })
  })

  it('PATCH /management/holidays/{id}/status/', async () => {
    await patchHolidayStatus(4, { status: false })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/4/status/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ status: false }),
    })
  })

  it('DELETE /management/holidays/{id}/', async () => {
    await deleteHoliday(5)
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/5/`)
    expect(lastFetchCall()?.[1]).toMatchObject({ method: 'DELETE' })
  })

  it('GET /management/activity-types/ defaults to page 1 without a query string', async () => {
    await fetchActivityTypesList()
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/activity-types/`)
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /management/activity-types/ with optional query params', async () => {
    await fetchActivityTypesList({ search: 'Blog', page: 2 })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/activity-types/?search=Blog&page=2`)
  })

  it('GET /management/categories/ defaults to page 1 without a query string', async () => {
    await fetchCategoriesList()
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/categories/`)
    expect(lastFetchCall()?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer contract-access-token',
    })
  })

  it('GET /management/categories/ with active_only', async () => {
    await fetchCategoriesList({ active_only: true, page: 2 })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/categories/?active_only=true&page=2`)
  })

  it('POST /management/categories/', async () => {
    await createCategory({ name: 'Wholesale', description: 'Trade communications' })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/categories/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ name: 'Wholesale', description: 'Trade communications' }),
    })
  })

  it('PATCH /management/categories/{id}/', async () => {
    await patchCategory(1, { name: 'Promotions updated', status: false })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/categories/1/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ name: 'Promotions updated', status: false }),
    })
  })

  it('PATCH /management/categories/{id}/status/', async () => {
    await patchCategoryStatus(2, { status: false })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/categories/2/status/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ status: false }),
    })
  })

  it('DELETE /management/categories/{id}/', async () => {
    await deleteCategory(5)
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/categories/5/`)
    expect(lastFetchCall()?.[1]).toMatchObject({ method: 'DELETE' })
  })

  it('POST /management/activity-types/', async () => {
    await createActivityType({
      name: 'Launch',
      description: 'Notes',
      icon: 'e-learning',
      color: '#A01028',
      category_id: 1,
    })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/activity-types/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({
        name: 'Launch',
        description: 'Notes',
        icon: 'e-learning',
        color: '#A01028',
        category_id: 1,
      }),
    })
  })

  it('PATCH /management/activity-types/{id}/', async () => {
    await patchActivityType(1, { name: 'Blog post updated', status: false })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/activity-types/1/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ name: 'Blog post updated', status: false }),
    })
  })

  it('PATCH /management/activity-types/{id}/status/', async () => {
    await patchActivityTypeStatus(4, { status: false })
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/activity-types/4/status/`)
    expect(lastFetchCall()?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ status: false }),
    })
  })

  it('DELETE /management/activity-types/{id}/', async () => {
    await deleteActivityType(5)
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/activity-types/5/`)
    expect(lastFetchCall()?.[1]).toMatchObject({ method: 'DELETE' })
  })

  it('POST /management/holidays/import/ as multipart file', async () => {
    const file = new File(['name,start_date,end_date,status\n'], 'holidays.csv', {
      type: 'text/csv',
    })
    await importHolidaysCsv(file)
    expect(lastFetchCall()?.[0]).toBe(`${API}/management/holidays/import/`)
    const init = lastFetchCall()?.[1]
    expect(init?.method).toBe('POST')
    expect(init?.body).toBeInstanceOf(FormData)
    const headers = init?.headers as Record<string, string>
    expect(headers['Content-Type']).toBeUndefined()
    expect(headers.Authorization).toBe('Bearer contract-access-token')
  })
})