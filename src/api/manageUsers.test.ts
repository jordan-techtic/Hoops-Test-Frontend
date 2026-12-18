import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import { logoutLocal } from './client'
import {
  buildManageUsersListPath,
  fetchManageUsersList,
  patchManageUserStatus,
  probeManageUsersAccess,
  submitUserInvitation,
} from './manageUsers'
import { ApiError } from './errors'

describe('manage-users API', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('builds list URLs with a trailing slash', () => {
    expect(buildManageUsersListPath()).toBe('/manage-users/users/')
    expect(buildManageUsersListPath({ page: 1 })).toBe('/manage-users/users/')
    expect(buildManageUsersListPath({ page: 2 })).toBe('/manage-users/users/?page=2')
    expect(buildManageUsersListPath({ search: 'Jane Doe', role: 'Admin', status: 'active' })).toBe(
      '/manage-users/users/?search=Jane+Doe&role=Admin&status=active',
    )
  })

  it('loads the paginated user list', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [],
          total: 0,
          page: 1,
          page_size: 6,
          filter_options: { roles: [], statuses: ['active', 'inactive'] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await fetchManageUsersList({ page: 1 })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/manage-users/users/',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('submits invitations with a trimmed email', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 12,
          email: 'new.user@company.com',
          access: 'team_member',
          status: 'submitted',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await submitUserInvitation('  new.user@company.com  ')

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/manage-users/invitations/',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'new.user@company.com' }),
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('treats only 403 as denied manage-users access', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Forbidden.', code: 'forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(probeManageUsersAccess()).resolves.toBe(false)
  })

  it('rethrows transient manage-users probe failures', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Server error.', code: 'server_error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(probeManageUsersAccess()).rejects.toBeInstanceOf(ApiError)
  })

  it('patches user status by id', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 7, status: 'inactive' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await patchManageUserStatus(7, { status: 'inactive' })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/manage-users/users/7/status/',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'inactive' }),
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })
})