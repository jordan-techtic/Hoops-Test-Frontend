import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'
import { RequireAuth } from '../auth/RequireAuth'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RequireManageUsers } from '../auth/RequireManageUsers'
import { ManageActivityTypes } from '../pages/ManageActivityTypes'
import { ManageCategories } from '../pages/ManageCategories'
import { ManageHolidays } from '../pages/ManageHolidays'
import { ManageUsers } from '../pages/ManageUsers'
import { MyProfilePage } from '../pages/MyProfilePage'
import { SignInPage } from '../pages/SignInPage'
import { AnnualCalendar } from '../pages/AnnualCalendar'
import { WeekCalendar } from '../pages/WeekCalendar'

export const routeConfig: RouteObject[] = [
  { path: '/', element: <Navigate to="/my-profile" replace /> },
  { path: '/app', element: <Navigate to="/my-profile" replace /> },
  { path: '/sign-in', element: <SignInPage /> },
  {
    path: '/my-profile',
    element: (
      <RequireAuth>
        <MyProfilePage />
      </RequireAuth>
    ),
  },
  {
    path: '/calendar/year',
    element: (
      <RequireAuth>
        <AnnualCalendar />
      </RequireAuth>
    ),
  },
  {
    path: '/calendar/week',
    element: (
      <RequireAuth>
        <WeekCalendar />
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
  {
    path: '/management/holidays',
    element: (
      <RequireAuth>
        <RequireManageUsers>
          <ManageHolidays />
        </RequireManageUsers>
      </RequireAuth>
    ),
  },
  {
    path: '/management/activity-types',
    element: (
      <RequireAuth>
        <RequireManageUsers>
          <ManageActivityTypes />
        </RequireManageUsers>
      </RequireAuth>
    ),
  },
  {
    path: '/management/activity-types/new',
    element: (
      <RequireAuth>
        <RequireManageUsers>
          <ManageActivityTypes />
        </RequireManageUsers>
      </RequireAuth>
    ),
  },
  {
    path: '/management/categories',
    element: (
      <RequireAuth>
        <RequireManageUsers>
          <ManageCategories />
        </RequireManageUsers>
      </RequireAuth>
    ),
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routeConfig)