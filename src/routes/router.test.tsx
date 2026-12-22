import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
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
  permissionsProbeError: false,
  retryPermissionProbe: vi.fn(),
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

  it('blocks the create activity type route without manage permission', async () => {
    authState.status = 'authenticated'
    authState.canManageUsers = false
    authState.permissionsResolved = true

    renderRoute('/management/activity-types/new')

    expect(
      await screen.findByRole('heading', { name: /access restricted/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /create activity type/i })).not.toBeInTheDocument()
  })
})

const applicationRoutes: Array<{
  path: string
  heading: RegExp
  auth: 'authenticated' | 'unauthenticated'
  ready?: RegExp
}> = [
  { path: '/', heading: /^my profile$/i, auth: 'authenticated', ready: /sam\.rivera@calendarflow\.io/i },
  { path: '/sign-in', heading: /sign in/i, auth: 'unauthenticated' },
  { path: '/app', heading: /^my profile$/i, auth: 'authenticated', ready: /sam\.rivera@calendarflow\.io/i },
  {
    path: '/my-profile',
    heading: /^my profile$/i,
    auth: 'authenticated',
    ready: /sam\.rivera@calendarflow\.io/i,
  },
  { path: '/manage-users', heading: /manage users/i, auth: 'authenticated', ready: /john\.doe@company\.com/i },
  {
    path: '/management/holidays',
    heading: /holiday management/i,
    auth: 'authenticated',
    ready: /New Year's Day/,
  },
  {
    path: '/management/activity-types',
    heading: /^manage activity$/i,
    auth: 'authenticated',
    ready: /Blog post/,
  },
  {
    path: '/management/activity-types/new',
    heading: /create activity type/i,
    auth: 'authenticated',
    ready: /Blog post/,
  },
  {
    path: '/management/categories',
    heading: /manage category/i,
    auth: 'authenticated',
    ready: /Promotions/,
  },
  {
    path: '/calendar/week',
    heading: /week calendar/i,
    auth: 'authenticated',
    ready: /No scheduled activities for this week/,
  },
  {
    path: '/calendar/year',
    heading: /annual calendar/i,
    auth: 'authenticated',
    ready: /No scheduled activities for this year/,
  },
  { path: '/not-a-real-route', heading: /page not found/i, auth: 'unauthenticated' },
]

function expectContractFetchCalls() {
  const calls = vi.mocked(fetch).mock.calls
  expect(calls.length).toBeGreaterThan(0)
  for (const [url, init] of calls) {
    expect(String(url)).toMatch(/^http:\/\/127\.0\.0\.1:8000\/api\//)
    expect(init?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer router-test-access' }),
    )
  }
}

describe('application routes', () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(createContractFetchMock()))
    writeTokens('router-test-access', 'router-test-refresh')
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

  it('renders every application route against contract-shaped API mocks', async () => {
    for (const { path, heading, auth, ready } of applicationRoutes) {
      authState.status = auth
      authState.canManageUsers = auth === 'authenticated'
      vi.mocked(fetch).mockClear()
      const { unmount } = renderRoute(path)
      expect(
        await screen.findByRole('heading', { name: heading, hidden: true }),
      ).toBeInTheDocument()
      if (ready) {
        expect(await screen.findByText(ready)).toBeInTheDocument()
      }
      expect(consoleError).not.toHaveBeenCalled()
      if (auth === 'authenticated') {
        expectContractFetchCalls()
      }
      unmount()
    }
  })

  it.each(applicationRoutes)(
    'renders $path without console errors',
    async ({ path, heading, auth, ready }) => {
      authState.status = auth
      authState.canManageUsers = auth === 'authenticated'

      renderRoute(path)

      expect(
        await screen.findByRole('heading', { name: heading, hidden: true }),
      ).toBeInTheDocument()
      if (ready) {
        expect(await screen.findByText(ready)).toBeInTheDocument()
      }
      expect(consoleError).not.toHaveBeenCalled()
    },
  )
})