import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { MyProfilePage } from '../pages/MyProfilePage'
import { SignInPage } from '../pages/SignInPage'

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: { status: string }) => unknown) =>
    selector({ status: 'unauthenticated' }),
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