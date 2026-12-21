import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { RequireManageUsers } from '../auth/RequireManageUsers'
import { createContractFetchMock, mockAuthStatus } from '../test/mockApi'
import { MyProfilePage } from '../pages/MyProfilePage'
import { SignInPage } from '../pages/SignInPage'
import { routeConfig } from './router'

const authState = vi.hoisted(() => ({
  status: 'authenticated' as 'unknown' | 'authenticated' | 'unauthenticated',
  permissionsResolved: true,
  canManageUsers: true,
  user: {
    authenticated: true,
    user_id: 4,
    username: 'sam.rivera',
  },
  bootstrap: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  refreshManageUsersPermission: vi.fn(),
}))

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
  getApiBaseUrl: () => 'http://127.0.0.1:8000',
  getApiRoot: () => 'http://127.0.0.1:8000/api',
}))

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))

function renderRoute(path: string) {
  const testRouter = createMemoryRouter(routeConfig, { initialEntries: [path] })
  return render(<RouterProvider router={testRouter} />)
}

describe('my-profile route guard', () => {
  it('redirects unauthenticated visitors to sign-in', async () => {
    authState.status = 'unauthenticated'

    const testRouter = createMemoryRouter(
      [
        { path: '/sign-in', element: <SignInPage /> },
        {
          path: '/my-profile',
          element: (
            <RequireAuth>
              <MyProfilePage />
            </RequireAuth>
          ),
        },
      ],
      { initialEntries: ['/my-profile'] },
    )

    render(<RouterProvider router={testRouter} />)

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
  })
})

describe('manage-users route guard', () => {
  it('blocks visitors without manage-users permission', async () => {
    authState.status = 'authenticated'
    authState.canManageUsers = false

    render(
      <RequireManageUsers>
        <p>Protected list</p>
      </RequireManageUsers>,
    )

    expect(
      await screen.findByRole('heading', { name: /access restricted/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Protected list')).not.toBeInTheDocument()
  })
})

describe('application routes', () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(createContractFetchMock()))
    authState.status = 'authenticated'
    authState.permissionsResolved = true
    authState.canManageUsers = true
    authState.user = { ...mockAuthStatus }
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleError.mockRestore()
    vi.unstubAllGlobals()
  })

  it.each([
    { path: '/', heading: /^my profile$/i, auth: 'authenticated' as const },
    { path: '/sign-in', heading: /sign in/i, auth: 'unauthenticated' as const },
    { path: '/app', heading: /^my profile$/i, auth: 'authenticated' as const },
    { path: '/my-profile', heading: /^my profile$/i, auth: 'authenticated' as const },
    { path: '/manage-users', heading: /manage users/i, auth: 'authenticated' as const },
    {
      path: '/calendar/week',
      heading: /week calendar/i,
      auth: 'authenticated' as const,
    },
    {
      path: '/calendar/year',
      heading: /annual calendar/i,
      auth: 'authenticated' as const,
    },
    { path: '/not-a-real-route', heading: /page not found/i, auth: 'unauthenticated' as const },
  ])('renders $path without console errors', async ({ path, heading, auth }) => {
    authState.status = auth
    authState.canManageUsers = auth === 'authenticated'

    renderRoute(path)

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('loads calendar screens from contract activity and annotation endpoints', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 8, 3))
    authState.status = 'authenticated'

    try {
      renderRoute('/calendar/year')
      await screen.findByRole('heading', { name: /2025-2026/i })

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>
      const requestedPaths = fetchMock.mock.calls.map((call) => {
        const input = call[0] as RequestInfo | URL
        if (typeof input === 'string') {
          return new URL(input).pathname + new URL(input).search
        }
        if (input instanceof URL) {
          return input.pathname + input.search
        }
        return new URL((input as Request).url).pathname + new URL((input as Request).url).search
      })

      expect(
        requestedPaths.some(
          (entry) =>
            entry.startsWith('/api/calendar/activities/?') &&
            entry.includes('start=2026-01-01') &&
            entry.includes('end=2026-12-31'),
        ),
      ).toBe(true)
      expect(
        requestedPaths.some(
          (entry) =>
            entry.startsWith('/api/calendar/annotations/?') &&
            entry.includes('start_date=2026-01-01') &&
            entry.includes('end_date=2026-12-31'),
        ),
      ).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})