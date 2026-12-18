import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { RequireManageUsers } from '../auth/RequireManageUsers'
import { MyProfilePage } from '../pages/MyProfilePage'
import { SignInPage } from '../pages/SignInPage'

const authState = vi.hoisted(() => ({
  status: 'unauthenticated' as 'unauthenticated' | 'authenticated',
  permissionsResolved: true,
  canManageUsers: false,
}))

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
}))

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))

describe('my-profile route guard', () => {
  it('redirects unauthenticated visitors to sign-in', async () => {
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