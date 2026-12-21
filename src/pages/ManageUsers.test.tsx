import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import type { ManageUsersListResponse } from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { ManageUsers } from './ManageUsers'

const profilePayload = {
  first_name: 'Amy',
  last_name: 'Morse',
  email: 'amy.morse@calendarflow.io',
  phone: '',
  role: 'Admin',
  bio: '',
  avatar_url: null,
  organization_access: [],
  updated_at: null,
}

const listPage1: ManageUsersListResponse = {
  results: [
    {
      id: 1,
      first_name: 'John',
      last_name: 'Doe',
      email: 'john.doe@company.com',
      role: 'Super Admin',
      status: 'active',
      last_active_at: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    },
    {
      id: 4,
      first_name: 'Emily',
      last_name: 'Watson',
      email: 'emily.w@company.com',
      role: 'Admin',
      status: 'inactive',
      last_active_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ],
  total: 8,
  page: 1,
  page_size: 6,
  filter_options: { roles: ['Super Admin', 'Admin'], statuses: ['active', 'inactive'] },
}

const listPage2: ManageUsersListResponse = {
  ...listPage1,
  page: 2,
  results: [
    {
      id: 10,
      first_name: 'David',
      last_name: 'Kim',
      email: 'david.k@company.com',
      role: 'Admin',
      status: 'active',
      last_active_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    },
  ],
  total: 8,
}

const emptyList: ManageUsersListResponse = {
  results: [],
  total: 0,
  page: 1,
  page_size: 6,
  filter_options: { roles: ['Admin'], statuses: ['active', 'inactive'] },
}

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: { signOut: () => void }) => unknown) =>
    selector({ signOut: vi.fn() }),
}))

function mockFetchSequence(
  handlers: Array<(input: RequestInfo | URL, init?: RequestInit) => Response | Promise<Response>>,
) {
  const fetchMock = vi.mocked(fetch)
  for (const handler of handlers) {
    fetchMock.mockImplementationOnce(async (input, init) => handler(input, init))
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function manageUsersSearchFromRequest(input: RequestInfo | URL): string | null {
  const href =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : (input as Request).url
  const url = new URL(href, 'http://127.0.0.1')
  if (!url.pathname.startsWith('/api/manage-users/users/')) {
    return null
  }
  return url.searchParams.get('search')
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ManageUsers />
    </MemoryRouter>,
  )
}

describe('ManageUsers', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('test-access', 'test-refresh')
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('shows loading then user rows from the API', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()

    expect(screen.getByText(/loading users/i)).toBeInTheDocument()
    expect(await screen.findByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('john.doe@company.com')).toBeInTheDocument()
    expect(screen.getByText('Showing 1-6 of 8 users')).toBeInTheDocument()
  })

  it('shows list error without stale rows', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse({ detail: 'User list retrieval failed.', code: 'server_error' }, 500),
    ])

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('User list retrieval failed.')
    expect(screen.queryByText('John Doe')).not.toBeInTheDocument()
  })

  it('shows empty results separately from errors', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(emptyList),
    ])

    renderPage()

    expect(await screen.findByText(/no users match/i)).toBeInTheDocument()
    expect(screen.getByText('Showing 0-0 of 0 users')).toBeInTheDocument()
  })

  it('searches users and resets to page one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    fetchMock.mockImplementation(async (input) => {
      const search = manageUsersSearchFromRequest(input)
      if (search === 'Emily') {
        return jsonResponse({
          ...emptyList,
          results: [listPage1.results[1]],
          total: 1,
        })
      }
      if (search !== null) {
        return jsonResponse(listPage1)
      }
      return jsonResponse(profilePayload)
    })

    const searchField = screen.getByPlaceholderText(/search users/i)
    await user.click(searchField)
    await user.paste('Emily')
    await vi.advanceTimersByTimeAsync(350)

    await waitFor(() => {
      expect(screen.getByText('Emily Watson')).toBeInTheDocument()
      expect(screen.queryByText('John Doe')).not.toBeInTheDocument()
    })
  })

  it('paginates while keeping filters', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('page=2')) {
        return jsonResponse(listPage2)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: '2' }))
    expect(await screen.findByText('David Kim')).toBeInTheDocument()
    expect(screen.getByText('Showing 7-8 of 8 users')).toBeInTheDocument()
  })

  it('blocks invalid invitation email client-side', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    await user.click(screen.getByRole('button', { name: /invite user/i }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/email address/i), 'not-valid')
    await user.click(within(dialog).getByRole('button', { name: /send invitation/i }))

    expect(await within(dialog).findByText(/valid email/i)).toBeInTheDocument()
  })

  it('shows invitation success and failure feedback', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
      () =>
        jsonResponse(
          {
            id: 1,
            email: 'new.user@company.com',
            access: 'team_member',
            status: 'submitted',
          },
          201,
        ),
    ])

    renderPage()
    await screen.findByText('John Doe')

    await user.click(screen.getByRole('button', { name: /invite user/i }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/email address/i), 'new.user@company.com')
    await user.click(within(dialog).getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Invitation sent to new.user@company.com.')
    })
  })

  it('exposes a text label for the search field', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    expect(screen.getByLabelText('Search users')).toBeInTheDocument()
  })

  it('does not apply a mutation refresh after filters change', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)
    let resolvePatch: (value: Response) => void
    const patchPending = new Promise<Response>((resolve) => {
      resolvePatch = resolve
    })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/status/') && init?.method === 'PATCH') {
        return patchPending
      }
      const search = manageUsersSearchFromRequest(input)
      if (search === 'Emily') {
        return jsonResponse({
          ...emptyList,
          results: [listPage1.results[1]],
          total: 1,
        })
      }
      if (search !== null) {
        return jsonResponse(listPage1)
      }
      return jsonResponse(profilePayload)
    })

    void user.click(screen.getByRole('switch', { name: /john doe account active/i }))
    const searchField = screen.getByPlaceholderText(/search users/i)
    await user.click(searchField)
    await user.paste('Emily')
    await vi.advanceTimersByTimeAsync(350)
    expect(await screen.findByText('Emily Watson')).toBeInTheDocument()

    resolvePatch!(jsonResponse({ id: 1, status: 'inactive' }))
    await vi.waitFor(() => {
      expect(screen.getByText('Emily Watson')).toBeInTheDocument()
    })
    expect(screen.queryByText('John Doe')).not.toBeInTheDocument()
  })

  it('keeps updated status when the follow-up list refresh fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/status/') && init?.method === 'PATCH') {
        return jsonResponse({ id: 1, status: 'inactive' })
      }
      if (url.includes('manage-users/users')) {
        return jsonResponse({ detail: 'User list retrieval failed.', code: 'server_error' }, 500)
      }
      return jsonResponse(profilePayload)
    })

    const activeSwitch = screen.getByRole('switch', { name: /john doe account active/i })
    await user.click(activeSwitch)

    expect(await screen.findByRole('status')).toHaveTextContent('Account access turned off.')
    expect(screen.getByRole('switch', { name: /john doe account inactive/i })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByText('John Doe')).toBeInTheDocument()
  })

  it('rolls back switch state when status change fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
      () =>
        jsonResponse(
          { detail: 'You cannot disable your own account.', code: 'conflict' },
          409,
        ),
    ])

    renderPage()
    await screen.findByText('John Doe')

    const activeSwitch = screen.getByRole('switch', { name: /john doe account active/i })
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')

    await user.click(activeSwitch)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You cannot disable your own account.',
    )
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
  })

  it('removes a deactivated user under the Active filter and reports refresh failure separately', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)
    const activeOnlyJohn: ManageUsersListResponse = {
      ...listPage1,
      results: [listPage1.results[0]],
      total: 1,
    }

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
    ])

    renderPage()
    await screen.findByText('John Doe')

    let activeListLoads = 0
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/status/') && init?.method === 'PATCH') {
        return jsonResponse({ id: 1, status: 'inactive' })
      }
      if (url.includes('manage-users/users') && !url.includes('/status/')) {
        if (url.includes('status=active')) {
          activeListLoads += 1
          if (activeListLoads === 1) {
            return jsonResponse(activeOnlyJohn)
          }
          return jsonResponse({ detail: 'User list retrieval failed.', code: 'server_error' }, 500)
        }
        return jsonResponse(listPage1)
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: /status: all/i }))
    await user.click(screen.getByRole('option', { name: /^active$/i }))
    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument()
      expect(screen.queryByText('Emily Watson')).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('switch', { name: /john doe account active/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Account access turned off.')
    await waitFor(() => {
      expect(screen.queryByText('John Doe')).not.toBeInTheDocument()
    })
    expect(screen.getByRole('alert')).toHaveTextContent(/could not refresh the user list/i)
  })
})