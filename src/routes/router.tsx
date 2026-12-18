import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import { RequireAuth } from '../auth/RequireAuth'
import { AppLayout } from '../layouts/AppLayout'
import { AppHomePage } from '../pages/AppHomePage'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RequireManageUsers } from '../auth/RequireManageUsers'
import { ManageUsers } from '../pages/ManageUsers'
import { MyProfilePage } from '../pages/MyProfilePage'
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
    path: '/manage-users',
    element: (
      <RequireAuth>
        <RequireManageUsers>
          <ManageUsers />
        </RequireManageUsers>
      </RequireAuth>
    ),
  },
]

export const router = createBrowserRouter(routeConfig)