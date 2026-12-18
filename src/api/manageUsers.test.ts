import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import { listManageUsers, patchManageUserStatus, submitUserInvitation } from './manageUsers'

describe('manageUsers API module', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('GETs the paginated user list at the contract path', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [],
          total: 0,
          page: 1,
          page_size: 20,
          filter_options: { roles: [], statuses: ['active', 'inactive'] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await listManageUsers({ search: 'jamie', role: 'Manager', status: 'active', page: 2 })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/manage-users/users/?search=jamie&role=Manager&status=active&page=2',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('uses the trailing slash when no query parameters are present', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [],
          total: 0,
          page: 1,
          page_size: 20,
          filter_options: { roles: [], statuses: ['active', 'inactive'] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await listManageUsers()

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://127.0.0.1:8000/api/manage-users/users/')
  })

  it('POSTs invitations with email body', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 1,
          email: 'invitee@example.com',
          access: 'team_member',
          status: 'submitted',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await submitUserInvitation('invitee@example.com')

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/manage-users/invitations/',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'invitee@example.com' }),
      }),
    )
  })

  it('PATCHes user status at the user-scoped path', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 42, status: 'inactive' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await patchManageUserStatus(42, 'inactive')

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/manage-users/users/42/status/',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'inactive' }),
      }),
    )
  })
})