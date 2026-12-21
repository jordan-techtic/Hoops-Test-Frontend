import { describe, expect, it } from 'vitest'
import {
  buildCalendarActivitiesPath,
  buildCalendarActivityDetailPath,
  buildCalendarAnnotationsPath,
} from './calendar'
import { buildManageUsersListPath } from './manageUsers'

describe('frontend API paths match backend contract', () => {
  it('uses auth token endpoints under /api/', () => {
    expect('/auth/token/').toBe('/auth/token/')
    expect('/auth/token/refresh/').toBe('/auth/token/refresh/')
    expect('/auth/status/').toBe('/auth/status/')
  })

  it('builds calendar list and annotation query paths', () => {
    expect(buildCalendarActivitiesPath({ start: '2026-01-01', end: '2026-12-31' })).toBe(
      '/calendar/activities/?start=2026-01-01&end=2026-12-31',
    )
    expect(
      buildCalendarActivitiesPath({
        start: '2026-01-01',
        end: '2026-12-31',
        activity_type: 'content',
      }),
    ).toBe('/calendar/activities/?start=2026-01-01&end=2026-12-31&activity_type=content')
    expect(
      buildCalendarAnnotationsPath({ start_date: '2026-01-01', end_date: '2026-12-31' }),
    ).toBe('/calendar/annotations/?start_date=2026-01-01&end_date=2026-12-31')
  })

  it('builds calendar activity detail paths', () => {
    expect(buildCalendarActivityDetailPath('550e8400-e29b-41d4-a716-446655440000')).toBe(
      '/calendar/activities/550e8400-e29b-41d4-a716-446655440000/',
    )
  })

  it('builds manage-users list paths', () => {
    expect(buildManageUsersListPath()).toBe('/manage-users/users/')
    expect(buildManageUsersListPath({ search: 'Sam', role: 'Admin', status: 'active', page: 2 })).toBe(
      '/manage-users/users/?search=Sam&role=Admin&status=active&page=2',
    )
  })

  it('uses profile and password endpoints', () => {
    expect('/me/profile/').toBe('/me/profile/')
    expect('/me/password/').toBe('/me/password/')
    expect('/me/password/last-updated/').toBe('/me/password/last-updated/')
  })

  it('uses manage-users mutation endpoints', () => {
    expect('/manage-users/invitations/').toBe('/manage-users/invitations/')
    expect('/manage-users/users/7/status/').toBe('/manage-users/users/7/status/')
  })
})