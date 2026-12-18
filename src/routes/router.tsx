import { createBrowserRouter } from 'react-router-dom'
import { RequireAuth } from '../auth/RequireAuth'
import { AppLayout } from '../layouts/AppLayout'
import { AppHomePage } from '../pages/AppHomePage'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { MyProfilePage } from '../pages/MyProfilePage'
import { SignInPage } from '../pages/SignInPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'sign-in', element: <SignInPage /> },
      {
        path: 'app',
        element: (
          <RequireAuth>
            <AppHomePage />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/my-profile',
    element: (
      <RequireAuth>
        <MyProfilePage />
      </RequireAuth>
    ),
  },
])