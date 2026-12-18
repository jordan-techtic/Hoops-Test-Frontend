import { render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal, resetRefreshQueue } from '../api/client'
import { AuthProvider } from '../auth/AuthProvider'
import { useAuthStore } from '../auth/authStore'
import { writeTokens } from '../auth/tokenStorage'
import { createContractFetchHandler } from '../test/mockApi'
import { routeConfig } from './router'

function renderRoute(path: string, options: { authenticated?: boolean } = {}) {
  const authenticated =
    options.authenticated ??
    (path !== '/' && path !== '/sign-in' && !path.startsWith('/not-a-real'))

  if (authenticated) {
    writeTokens('test-access-token', 'test-refresh-token')
  } else {
    logoutLocal()
  }

  const memoryRouter = createMemoryRouter(routeConfig, {
    initialEntries: [path],
    initialIndex: 0,
  })

  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

  const view = render(
    <AuthProvider>
      <RouterProvider router={memoryRouter} />
    </AuthProvider>,
  )

  return { ...view, consoleError, authenticated }
}

describe('application routes', () => {
  beforeEach(() => {
    logoutLocal()
    resetRefreshQueue()
    useAuthStore.setState({ status: 'unknown', user: null })
    vi.stubGlobal('fetch', vi.fn(createContractFetchHandler()))
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    sessionStorage.clear()
    logoutLocal()
    useAuthStore.setState({ status: 'unknown', user: null })
  })

  it('renders the home route with health data from the API', async () => {
    const { consoleError } = renderRoute('/', { authenticated: false })

    expect(await screen.findByRole('heading', { name: /welcome to hoops/i })).toBeInTheDocument()
    expect(await screen.findByText('healthy')).toBeInTheDocument()
    expect(screen.getByText('ok')).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders the sign-in route for visitors', async () => {
    const { consoleError } = renderRoute('/sign-in', { authenticated: false })

    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('unauthenticated')
    })

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders the protected app home when the session is valid', async () => {
    const { consoleError } = renderRoute('/app')

    expect(await screen.findByRole('heading', { name: /application area/i })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent(/signed in as\s+sam\.rivera/i)
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders the my-profile route with profile API data', async () => {
    const { consoleError } = renderRoute('/my-profile')

    expect(await screen.findByRole('heading', { name: /my profile/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sam Rivera' })).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders the calendar route for authenticated users', async () => {
    const { consoleError } = renderRoute('/calendar')

    expect(await screen.findByRole('heading', { name: /^calendar$/i })).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders the manage-users route with the user list from the API', async () => {
    const { consoleError } = renderRoute('/manage-users')

    expect(await screen.findByText('Jamie Nguyen')).toBeInTheDocument()
    expect(screen.getByText('jamie@example.com')).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders the not-found route inside the shell', async () => {
    const { consoleError } = renderRoute('/not-a-real-page', { authenticated: false })

    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /main/i })).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })
})