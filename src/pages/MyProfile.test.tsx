import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MyProfilePage } from './MyProfile'
import { writeTokens } from '../auth/tokenStorage'

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: {
    user: { user_id: number; username: string; authenticated: boolean }
    status: 'authenticated'
    signOut: () => void
  }) => unknown) =>
    selector({
      user: { user_id: 4, username: 'sam.rivera', authenticated: true },
      status: 'authenticated',
      signOut: vi.fn(),
    }),
}))

const sampleProfile = {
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

function mockProfileEndpoints(
  fetchMock: ReturnType<typeof vi.fn>,
  overrides?: {
    profile?: typeof sampleProfile
    profileStatus?: number
    patchStatus?: number
    patchBody?: (body: unknown) => void
    passwordStatus?: number
    passwordDetail?: string
  },
) {
  fetchMock.mockImplementation((input: RequestInfo, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.url
    const method = init?.method ?? 'GET'

    if (url.endsWith('/api/me/profile/') && method === 'GET') {
      if (overrides?.profileStatus && overrides.profileStatus !== 200) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ detail: 'Profile retrieval failed.', code: 'server_error' }),
            {
              status: overrides.profileStatus,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify(overrides?.profile ?? sampleProfile), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    }

    if (url.endsWith('/api/me/password/last-updated/')) {
      return Promise.resolve(
        new Response(JSON.stringify({ last_changed_at: '2026-01-01T00:00:00.000Z' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    }

    if (url.endsWith('/api/me/profile/') && method === 'PATCH') {
      overrides?.patchBody?.(JSON.parse(String(init?.body)))
      if (overrides?.patchStatus && overrides.patchStatus !== 200) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: 'Invalid email.', code: 'invalid' }), {
            status: overrides.patchStatus,
            headers: { 'Content-Type': 'application/json' },
          }),
        )
      }
      const body = JSON.parse(String(init?.body)) as Record<string, string>
      return Promise.resolve(
        new Response(
          JSON.stringify({
            ...sampleProfile,
            ...body,
            updated_at: '2026-01-11T08:00:00.000Z',
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
    }

    if (url.endsWith('/api/me/password/') && method === 'POST') {
      if (overrides?.passwordStatus && overrides.passwordStatus !== 200) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              detail: overrides.passwordDetail ?? 'Request failed',
              code: 'invalid',
            }),
            {
              status: overrides.passwordStatus,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify({ detail: 'Password changed.' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    }

    if (url.endsWith('/api/auth/status/')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({ authenticated: true, user_id: 4, username: 'sam.rivera' }),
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

function renderMyProfile() {
  const user = userEvent.setup()

  render(
    <MemoryRouter initialEntries={['/my-profile']}>
      <Routes>
        <Route path="/my-profile" element={<MyProfilePage />} />
        <Route path="/sign-in" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  )

  return { user }
}

describe('MyProfilePage', () => {
  beforeEach(() => {
    writeTokens('access-token', 'refresh-token')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('loads and shows the authenticated user profile', async () => {
    mockProfileEndpoints(vi.mocked(fetch))

    renderMyProfile()

    expect(screen.getByText(/loading profile/i)).toBeInTheDocument()

    expect(await screen.findByRole('heading', { name: /my profile/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sam Rivera' })).toBeInTheDocument()
    expect(screen.getByText('Chukar Cherries HQ')).toBeInTheDocument()
    expect(screen.getByText(/profile last updated/i)).toBeInTheDocument()
  })

  it('shows a load error without profile details', async () => {
    mockProfileEndpoints(vi.mocked(fetch), { profileStatus: 500 })

    renderMyProfile()

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to load profile/i)
    expect(screen.queryByRole('heading', { name: 'Sam Rivera' })).not.toBeInTheDocument()
  })

  it('shows an access denial without profile details', async () => {
    mockProfileEndpoints(vi.mocked(fetch), { profileStatus: 403 })

    renderMyProfile()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText('sam@example.com')).not.toBeInTheDocument()
  })

  it('edits and saves profile fields', async () => {
    mockProfileEndpoints(vi.mocked(fetch))
    const { user } = renderMyProfile()

    await screen.findByRole('heading', { name: 'Sam Rivera' })
    await user.click(screen.getByRole('button', { name: /edit profile/i }))

    const phoneInput = screen.getByLabelText(/phone number/i)
    await user.clear(phoneInput)
    await user.type(phoneInput, '555-0199')

    await user.click(screen.getByRole('button', { name: /save profile/i }))

    await waitFor(() => {
      expect(screen.getByDisplayValue('555-0199')).toBeInTheDocument()
    })
  })

  it('keeps entered profile values when email validation fails', async () => {
    mockProfileEndpoints(vi.mocked(fetch))
    const { user } = renderMyProfile()

    await screen.findByRole('heading', { name: 'Sam Rivera' })
    await user.click(screen.getByRole('button', { name: /edit profile/i }))

    const emailInput = screen.getByLabelText(/email address/i)
    const phoneInput = screen.getByLabelText(/phone number/i)
    await user.clear(emailInput)
    await user.type(emailInput, 'not-an-email')
    await user.clear(phoneInput)
    await user.type(phoneInput, '555-0200')

    await user.click(screen.getByRole('button', { name: /save profile/i }))

    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument()
    expect(screen.getByDisplayValue('555-0200')).toBeInTheDocument()
    expect(screen.getByDisplayValue('not-an-email')).toBeInTheDocument()
  })

  it('masks password fields and submits a change request', async () => {
    mockProfileEndpoints(vi.mocked(fetch))
    const { user } = renderMyProfile()

    await screen.findByRole('heading', { name: /change password/i })

    expect(screen.getByLabelText(/current password/i)).toHaveAttribute('type', 'password')
    expect(screen.getByLabelText(/^new password$/i)).toHaveAttribute('type', 'password')
    expect(screen.getByLabelText(/confirm new password/i)).toHaveAttribute('type', 'password')

    await user.type(screen.getByLabelText(/current password/i), 'old-pass')
    await user.type(screen.getByLabelText(/^new password$/i), 'new-pass')
    await user.type(screen.getByLabelText(/confirm new password/i), 'new-pass')
    await user.click(screen.getByRole('button', { name: /change password/i }))

    await waitFor(() => {
      expect(vi.mocked(fetch).mock.calls.some(([, init]) => {
        if (!String(init?.body).includes('current_password')) {
          return false
        }
        return true
      })).toBe(true)
    })
  })

  it('retains profile edits when password change fails', async () => {
    mockProfileEndpoints(vi.mocked(fetch), {
      passwordStatus: 400,
      passwordDetail: 'Current password is incorrect.',
    })

    const { user } = renderMyProfile()
    await screen.findByRole('heading', { name: 'Sam Rivera' })
    await user.click(screen.getByRole('button', { name: /edit profile/i }))

    const roleInput = screen.getByLabelText(/^role$/i)
    await user.clear(roleInput)
    await user.type(roleInput, 'Analyst')

    await user.type(screen.getByLabelText(/current password/i), 'wrong')
    await user.type(screen.getByLabelText(/^new password$/i), 'new-pass')
    await user.type(screen.getByLabelText(/confirm new password/i), 'new-pass')
    await user.click(screen.getByRole('button', { name: /change password/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/current password/i)
    expect(screen.getByDisplayValue('Analyst')).toBeInTheDocument()
  })
})