import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ManageUsersPage } from './ManageUsers'
import { writeTokens } from '../auth/tokenStorage'
import type { ManageUsersListResponse } from '../api/types'

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: {
    user: { user_id: number; username: string; authenticated: boolean }
    status: 'authenticated'
    signOut: () => void
  }) => unknown) =>
    selector({
      user: { user_id: 1, username: 'admin.user', authenticated: true },
      status: 'authenticated',
      signOut: vi.fn(),
    }),
}))

const sampleProfile = {
  first_name: 'Admin',
  last_name: 'User',
  email: 'admin@example.com',
  phone: '',
  role: 'Manager',
  bio: '',
  avatar_url: null,
  organization_access: [{ name: 'Chukar Cherries HQ' }],
  updated_at: null,
}

const defaultUsersResponse: ManageUsersListResponse = {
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
    {
      id: 11,
      first_name: 'Riley',
      last_name: 'Brooks',
      email: 'riley@example.com',
      role: 'Manager',
      status: 'inactive',
      last_active_at: null,
    },
  ],
  total: 2,
  page: 1,
  page_size: 20,
  filter_options: {
    roles: ['Manager', 'Team member'],
    statuses: ['active', 'inactive'],
  },
}

type MockOptions = {
  listStatus?: number
  listDetail?: string
  listBody?: ManageUsersListResponse
  inviteStatus?: number
  inviteDetail?: string
  statusPatchStatus?: number
  statusPatchDetail?: string
  onListQuery?: (url: string) => void
  onInviteBody?: (body: unknown) => void
  onStatusPatch?: (userId: string, body: unknown) => void
}

function mockManageUsersApi(fetchMock: ReturnType<typeof vi.fn>, options: MockOptions = {}) {
  fetchMock.mockImplementation((input: RequestInfo, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.url
    const method = init?.method ?? 'GET'

    if (url.includes('/api/me/profile/') && method === 'GET') {
      return Promise.resolve(
        new Response(JSON.stringify(sampleProfile), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    }

    if (url.includes('/api/manage-users/users/') && method === 'GET') {
      options.onListQuery?.(url)
      if (options.listStatus && options.listStatus !== 200) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              detail: options.listDetail ?? 'User list retrieval failed.',
              code: options.listStatus === 403 ? 'permission_denied' : 'server_error',
            }),
            {
              status: options.listStatus,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify(options.listBody ?? defaultUsersResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    }

    if (url.endsWith('/api/manage-users/invitations/') && method === 'POST') {
      options.onInviteBody?.(JSON.parse(String(init?.body)))
      if (options.inviteStatus && options.inviteStatus !== 201) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              detail: options.inviteDetail ?? 'Invitation submission failed.',
              code: options.inviteStatus === 409 ? 'conflict' : 'invalid',
            }),
            {
              status: options.inviteStatus,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        )
      }
      const body = JSON.parse(String(init?.body)) as { email: string }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 99,
            email: body.email,
            access: 'team_member',
            status: 'submitted',
          }),
          {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
    }

    const statusMatch = url.match(/\/api\/manage-users\/users\/(\d+)\/status\/$/)
    if (statusMatch && method === 'PATCH') {
      const userId = statusMatch[1]
      options.onStatusPatch?.(userId, JSON.parse(String(init?.body)))
      if (options.statusPatchStatus && options.statusPatchStatus !== 200) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              detail:
                options.statusPatchDetail ??
                'You cannot disable your own account.',
              code: 'conflict',
            }),
            {
              status: options.statusPatchStatus,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        )
      }
      const body = JSON.parse(String(init?.body)) as { status: 'active' | 'inactive' }
      return Promise.resolve(
        new Response(JSON.stringify({ id: Number(userId), status: body.status }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    }

    if (url.endsWith('/api/auth/status/')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({ authenticated: true, user_id: 1, username: 'admin.user' }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
    }

    return Promise.resolve(
      new Response(JSON.stringify({ detail: 'Not found.', code: 'not_found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
  })
}

function renderManageUsers() {
  const user = userEvent.setup()

  render(
    <MemoryRouter initialEntries={['/manage-users']}>
      <Routes>
        <Route path="/manage-users" element={<ManageUsersPage />} />
      </Routes>
    </MemoryRouter>,
  )

  return { user }
}

describe('ManageUsersPage', () => {
  beforeEach(() => {
    writeTokens('access-token', 'refresh-token')
    vi.stubGlobal('fetch', vi.fn())
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('shows loading then renders the user list for authorized managers', async () => {
    mockManageUsersApi(vi.mocked(fetch))

    renderManageUsers()

    expect(screen.getByRole('status', { name: '' })).toHaveTextContent(/loading users/i)

    expect(await screen.findByText('Jamie Nguyen')).toBeInTheDocument()
    expect(screen.getByText('Jamie Nguyen')).toBeInTheDocument()
    expect(screen.getByText('jamie@example.com')).toBeInTheDocument()
    expect(screen.getByText('Showing 1–2 of 2 users')).toBeInTheDocument()
  })

  it('denies access without manager permission', async () => {
    mockManageUsersApi(vi.mocked(fetch), {
      listStatus: 403,
      listDetail: 'You do not have permission to manage users.',
    })

    renderManageUsers()

    expect(await screen.findByRole('alert')).toHaveTextContent(/access denied/i)
    expect(screen.queryByText('Jamie Nguyen')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /invite user/i })).not.toBeInTheDocument()
  })

  it('shows a list error without stale rows', async () => {
    mockManageUsersApi(vi.mocked(fetch), {
      listStatus: 500,
      listDetail: 'User list retrieval failed.',
    })

    renderManageUsers()

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to load users/i)
    expect(screen.queryByText('Jamie Nguyen')).not.toBeInTheDocument()
  })

  it('shows an empty result when no users match', async () => {
    mockManageUsersApi(vi.mocked(fetch), {
      listBody: {
        ...defaultUsersResponse,
        results: [],
        total: 0,
      },
    })

    renderManageUsers()

    expect(await screen.findByText(/no users match your search and filters/i)).toBeInTheDocument()
    expect(screen.getByText('Showing 0–0 of 0 users')).toBeInTheDocument()
  })

  it('combines search and filters in the list request', async () => {
    const onListQuery = vi.fn()
    mockManageUsersApi(vi.mocked(fetch), { onListQuery })

    const { user } = renderManageUsers()
    await screen.findByText('Jamie Nguyen')

    await user.type(screen.getByRole('searchbox'), 'jamie')
    await vi.advanceTimersByTimeAsync(350)

    await waitFor(() => {
      expect(onListQuery).toHaveBeenCalled()
      const lastCall = onListQuery.mock.calls.at(-1)?.[0] as string
      expect(lastCall).toContain('search=jamie')
    })

    await user.selectOptions(screen.getByLabelText(/^role$/i), 'Manager')
    await waitFor(() => {
      const lastCall = onListQuery.mock.calls.at(-1)?.[0] as string
      expect(lastCall).toContain('role=Manager')
    })

    await user.selectOptions(screen.getByLabelText(/^status$/i), 'active')
    await waitFor(() => {
      const lastCall = onListQuery.mock.calls.at(-1)?.[0] as string
      expect(lastCall).toContain('status=active')
    })
  })

  it('paginates while retaining active criteria', async () => {
    const onListQuery = vi.fn()
    mockManageUsersApi(vi.mocked(fetch), {
      onListQuery,
      listBody: {
        ...defaultUsersResponse,
        total: 40,
        page: 1,
      },
    })

    const { user } = renderManageUsers()
    await screen.findByText('Jamie Nguyen')

    const nextButton = screen.getByRole('button', { name: /^next$/i })
    expect(screen.getByRole('button', { name: /^prev$/i })).toBeDisabled()

    mockManageUsersApi(vi.mocked(fetch), {
      onListQuery,
      listBody: {
        ...defaultUsersResponse,
        total: 40,
        page: 2,
      },
    })

    await user.click(nextButton)

    await waitFor(() => {
      const lastCall = onListQuery.mock.calls.at(-1)?.[0] as string
      expect(lastCall).toContain('page=2')
    })
  })

  it('blocks invalid invitation email and accepts valid submissions', async () => {
    const onInviteBody = vi.fn()
    mockManageUsersApi(vi.mocked(fetch), { onInviteBody })

    const { user } = renderManageUsers()
    await screen.findByText('Jamie Nguyen')

    await user.click(screen.getByRole('button', { name: /invite user/i }))
    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    expect(await screen.findByText(/email address is required/i)).toBeInTheDocument()
    expect(onInviteBody).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/email address/i), 'new.user@example.com')
    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(onInviteBody).toHaveBeenCalledWith({ email: 'new.user@example.com' })
    })
    expect(await screen.findByText(/invitation submitted for new.user@example.com/i)).toBeInTheDocument()
  })

  it('shows invitation submission errors', async () => {
    mockManageUsersApi(vi.mocked(fetch), {
      inviteStatus: 409,
      inviteDetail: 'A user with that email already exists.',
    })

    const { user } = renderManageUsers()
    await screen.findByText('Jamie Nguyen')

    await user.click(screen.getByRole('button', { name: /invite user/i }))
    await user.type(screen.getByLabelText(/email address/i), 'jamie@example.com')
    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    expect(
      await screen.findByRole('alert', { name: '' }),
    ).toHaveTextContent(/already exists/i)
  })

  it('keeps the prior switch state when a status change fails', async () => {
    mockManageUsersApi(vi.mocked(fetch))

    const { user } = renderManageUsers()
    await screen.findByText('Jamie Nguyen')

    const jamieRow = screen.getByText('Jamie Nguyen').closest('tr')
    expect(jamieRow).not.toBeNull()
    const jamieSwitch = within(jamieRow as HTMLElement).getByRole('switch', {
      name: /account access for jamie nguyen/i,
    })
    expect(jamieSwitch).toBeChecked()

    mockManageUsersApi(vi.mocked(fetch), {
      statusPatchStatus: 409,
      statusPatchDetail: 'You cannot disable your own account.',
    })

    await user.click(jamieSwitch)

    expect(await within(jamieRow as HTMLElement).findByRole('alert')).toHaveTextContent(
      /cannot disable your own account/i,
    )
    expect(jamieSwitch).toBeChecked()
  })
})