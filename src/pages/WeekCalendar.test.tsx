import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import type { CalendarActivitiesResponse, CalendarAnnotationsResponse } from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import {
  addDays,
  formatIsoDateOnly,
  startOfWeekMonday,
} from '../utils/weekCalendarDates'
import { WeekCalendar } from './WeekCalendar'

const profilePayload = {
  first_name: 'Amy',
  last_name: 'Morse',
  email: 'amy.morse@calendarflow.io',
  phone: '',
  role: 'Marketing Team Member',
  bio: '',
  avatar_url: null,
  organization_access: [],
  updated_at: null,
}

function weekRangeIso(reference = new Date()) {
  const monday = startOfWeekMonday(reference)
  const sunday = addDays(monday, 6)
  return { start: formatIsoDateOnly(monday), end: formatIsoDateOnly(sunday), monday }
}

function buildActivitiesForWeek(monday: Date): CalendarActivitiesResponse {
  const wedIso = formatIsoDateOnly(addDays(monday, 2))
  const monIso = formatIsoDateOnly(monday)
  const sunIso = formatIsoDateOnly(addDays(monday, 6))
  return {
    count: 2,
    results: [
      {
        id: 'a1',
        title: 'Great Prosser Balloon Rally',
        start_date: wedIso,
        end_date: null,
        campaign_code: 'C3-M9-Y26',
        activity_type: 'promotion',
      },
      {
        id: 'a2',
        title: 'Great Prosser Balloon Rally',
        start_date: monIso,
        end_date: sunIso,
        campaign_code: 'C5-M9-Y26',
        activity_type: 'content',
      },
    ],
  }
}

const annotationsPayload: CalendarAnnotationsResponse = {
  observances: [{ id: 'o1', name: 'Labor Day', date: '2026-09-07' }],
  overlays: [
    {
      id: 'ov1',
      label: 'World Cup',
      color: '#76AB55',
      start_date: '2026-01-01',
      end_date: '2026-12-31',
    },
  ],
}

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: { signOut: () => void }) => unknown) =>
    selector({ signOut: vi.fn() }),
}))

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
  getApiBaseUrl: () => 'http://127.0.0.1:8000',
  getApiRoot: () => 'http://127.0.0.1:8000/api',
}))

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockCalendarFetch(options: {
  activities?: CalendarActivitiesResponse
  annotations?: CalendarAnnotationsResponse
  activitiesStatus?: number
  activitiesBody?: unknown
}) {
  const { monday } = weekRangeIso()
  const defaultActivities = buildActivitiesForWeek(monday)
  vi.mocked(fetch).mockImplementation(async (input) => {
    const url = String(input)
    if (url.includes('/me/profile/')) {
      return jsonResponse(profilePayload)
    }
    if (url.includes('/calendar/activities/')) {
      if (options.activitiesStatus && options.activitiesStatus !== 200) {
        return jsonResponse(
          options.activitiesBody ?? { detail: 'Failed.', code: 'server_error' },
          options.activitiesStatus,
        )
      }
      return jsonResponse(options.activities ?? defaultActivities)
    }
    if (url.includes('/calendar/annotations/')) {
      return jsonResponse(options.annotations ?? annotationsPayload)
    }
    return jsonResponse({ detail: 'Not found.', code: 'not_found' }, 404)
  })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <WeekCalendar />
    </MemoryRouter>,
  )
}

describe('WeekCalendar', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    writeTokens('test-access', 'test-refresh')
  })

  afterEach(() => {
    logoutLocal()
    vi.unstubAllGlobals()
  })

  it('loads activities and shows count, labels, and World Cup overlay', async () => {
    mockCalendarFetch({})

    renderPage()

    expect(await screen.findByText(/2 activities/i)).toBeInTheDocument()
    expect(screen.getByText(/marketing calendar/i)).toBeInTheDocument()
    expect(screen.getAllByText('Great Prosser Balloon Rally').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('World Cup')).toBeInTheDocument()
    expect(screen.getByText('Mon')).toBeInTheDocument()
    expect(screen.getByText('Sun')).toBeInTheDocument()
  })

  it('applies Content filter and Clear restores results', async () => {
    const user = userEvent.setup()
    const { monday } = weekRangeIso()
    const defaultActivities = buildActivitiesForWeek(monday)
    mockCalendarFetch({})
    renderPage()
    await screen.findByText(/2 activities/i)

    const filtered: CalendarActivitiesResponse = {
      count: 1,
      results: [defaultActivities.results[1]],
    }
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/calendar/activities/') && url.includes('activity_type=content')) {
        return jsonResponse(filtered)
      }
      if (url.includes('/calendar/activities/')) {
        return jsonResponse(defaultActivities)
      }
      if (url.includes('/calendar/annotations/')) {
        return jsonResponse(annotationsPayload)
      }
      if (url.includes('/me/profile/')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse({}, 404)
    })

    await user.click(screen.getByRole('button', { name: /^content$/i }))
    expect(await screen.findByText(/1 activity/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^clear$/i }))
    expect(await screen.findByText(/2 activities/i)).toBeInTheDocument()
  })

  it('shows zero count for empty successful response', async () => {
    mockCalendarFetch({
      activities: { count: 0, results: [] },
      annotations: { observances: [], overlays: [] },
    })
    renderPage()
    expect(await screen.findByText(/0 activities/i)).toBeInTheDocument()
    expect(screen.getByText(/no scheduled activities/i)).toBeInTheDocument()
  })

  it('shows empty activity message when observances or overlays are still present', async () => {
    mockCalendarFetch({
      activities: { count: 0, results: [] },
      annotations: annotationsPayload,
    })
    renderPage()
    expect(await screen.findByText(/no scheduled activities/i)).toBeInTheDocument()
    expect(screen.getByLabelText('World Cup')).toBeInTheDocument()
  })

  it('does not show zero count on retrieval failure', async () => {
    mockCalendarFetch({
      activitiesStatus: 500,
      activitiesBody: { detail: 'Activity list retrieval failed.', code: 'server_error' },
    })
    renderPage()
    await waitFor(() => {
      expect(screen.queryByText(/0 activities/i)).not.toBeInTheDocument()
    })
    expect(screen.getByRole('alert')).toHaveTextContent(/retrieval failed/i)
  })

  it('requests adjacent week when navigating', async () => {
    const user = userEvent.setup()
    const { monday } = weekRangeIso()
    mockCalendarFetch({})
    renderPage()
    await screen.findByText(/2 activities/i)

    const nextMonday = formatIsoDateOnly(addDays(monday, 7))
    const requested: string[] = []
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/calendar/activities/')) {
        requested.push(url)
        return jsonResponse(buildActivitiesForWeek(monday))
      }
      if (url.includes('/calendar/annotations/')) {
        return jsonResponse(annotationsPayload)
      }
      if (url.includes('/me/profile/')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse({}, 404)
    })

    await user.click(screen.getByRole('button', { name: /next week/i }))
    await waitFor(() => expect(requested.some((url) => url.includes(`start=${nextMonday}`))).toBe(true))
  })

  it('truncates long activity titles in cards', async () => {
    const longTitle = `${'Long title '.repeat(12)}end`
    const { monday } = weekRangeIso()
    const wedIso = formatIsoDateOnly(addDays(monday, 2))
    mockCalendarFetch({
      activities: {
        count: 1,
        results: [
          {
            id: 'long',
            title: longTitle,
            start_date: wedIso,
            end_date: null,
            campaign_code: 'C1',
            activity_type: 'promotion',
          },
        ],
      },
    })
    renderPage()
    const title = await screen.findByText(longTitle)
    expect(title).toHaveClass('wc-activity-card__title')
  })
})