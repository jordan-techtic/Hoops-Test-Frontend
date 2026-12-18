import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import { RequireAuth } from '../auth/RequireAuth'
import { AppLayout } from '../layouts/AppLayout'
import { AppHomePage } from '../pages/AppHomePage'
import { CalendarPage } from '../pages/CalendarPage'
import { HomePage } from '../pages/HomePage'
import { ManageUsersPage } from '../pages/ManageUsers'
import { MyProfilePage } from '../pages/MyProfile'
import { NotFoundPage } from '../pages/NotFoundPage'
import { SignInPage } from '../pages/SignInPage'

export const routeConfig: RouteObject[] = [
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
  {
    path: '/calendar',
    element: (
      <RequireAuth>
        <CalendarPage />
      </RequireAuth>
    ),
  },
  {
    path: '/manage-users',
    element: (
      <RequireAuth>
        <ManageUsersPage />
      </RequireAuth>
    ),
  },
]

export const router = createBrowserRouter(routeConfig)