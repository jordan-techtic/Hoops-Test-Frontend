import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarActivitiesResponse, CalendarAnnotationsResponse } from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { WeekCalendar } from './WeekCalendar'

const authState = vi.hoisted(() => ({
  status: 'authenticated' as const,
  signOut: vi.fn(),
}))

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
  getApiBaseUrl: () => 'http://127.0.0.1:8000',
  getApiRoot: () => 'http://127.0.0.1:8000/api',
}))

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))

vi.mock('../auth/permissions', () => ({
  useManageUsersPermission: () => false,
}))

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const sampleActivities: CalendarActivitiesResponse = {
  count: 2,
  results: [
    {
      id: 'a1',
      title: 'Great Prosser Balloon Rally',
      start_date: '2026-09-03',
      end_date: '2026-09-09',
      campaign_code: 'C5-M9-Y26',
      activity_type: 'promotion',
    },
    {
      id: 'a2',
      title: 'Harvest newsletter teaser',
      start_date: '2026-09-03',
      end_date: null,
      campaign_code: 'C3-M9-Y26',
      activity_type: 'content',
    },
  ],
}

function fetchUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input
  }
  if (input instanceof URL) {
    return input.href
  }
  return (input as Request).url
}

const sampleAnnotations: CalendarAnnotationsResponse = {
  observances: [{ id: '1', name: 'Labor Day', date: '2026-09-05' }],
  overlays: [
    {
      id: 'o1',
      label: 'World Cup',
      color: '#76AB55',
      start_date: '2026-09-01',
      end_date: '2026-09-30',
    },
  ],
}

describe('WeekCalendar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 8, 3))
    writeTokens('test-access', 'test-refresh')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(fetchUrl(input))
        const path = url.pathname
        if (path === '/api/calendar/activities/') {
          const activityType = url.searchParams.get('activity_type')
          if (activityType === 'content') {
            const contentOnly = sampleActivities.results.filter((row) => row.activity_type === 'content')
            return jsonResponse({ count: contentOnly.length, results: contentOnly })
          }
          return jsonResponse(sampleActivities)
        }
        if (path === '/api/calendar/annotations/') {
          return jsonResponse(sampleAnnotations)
        }
        if (path === '/api/me/profile/') {
          return jsonResponse({
            first_name: 'Amy',
            last_name: 'Morse',
            email: 'amy@example.com',
            phone: '',
            role: 'Marketing Team Member',
            bio: '',
            avatar_url: null,
            organization_access: [],
            updated_at: null,
          })
        }
        return jsonResponse({ detail: 'Not found.', code: 'not_found' }, 404)
      }),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('loads the current week and shows activities with count', async () => {
    render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByText('2 activities')).toBeInTheDocument()
    expect(screen.getByText('Harvest newsletter teaser')).toBeInTheDocument()
    expect(screen.getByText('Great Prosser Balloon Rally')).toBeInTheDocument()
    expect(screen.getByText('Labor Day')).toBeInTheDocument()
  })

  it('applies the Content filter and Clear action', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('2 activities')
    await user.click(screen.getByRole('button', { name: /content/i }))
    await waitFor(() => {
      expect(screen.getByText('1 activity')).toBeInTheDocument()
    })
    expect(screen.queryByText('Great Prosser Balloon Rally')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /clear/i }))
    await waitFor(() => {
      expect(screen.getByText('2 activities')).toBeInTheDocument()
    })
  })

  it('does not show zero count when loading fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(fetchUrl(input))
        if (url.pathname === '/api/calendar/activities/') {
          return jsonResponse({ detail: 'Activity list retrieval failed.', code: 'server_error' }, 500)
        }
        if (url.pathname === '/api/calendar/annotations/') {
          return jsonResponse(sampleAnnotations)
        }
        return jsonResponse({ avatar_url: null })
      }),
    )

    render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/retrieval failed/i)
    expect(screen.queryByText(/0 activities/i)).not.toBeInTheDocument()
  })

  it('keeps account navigation when calendar access is denied', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(fetchUrl(input))
        if (url.pathname === '/api/calendar/activities/') {
          return jsonResponse({ detail: 'Forbidden.', code: 'forbidden' }, 403)
        }
        if (url.pathname === '/api/calendar/annotations/') {
          return jsonResponse(sampleAnnotations)
        }
        if (url.pathname === '/api/me/profile/') {
          return jsonResponse({ avatar_url: null })
        }
        return jsonResponse({ detail: 'Not found.' }, 404)
      }),
    )

    render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/access restricted/i)
    expect(screen.getByRole('button', { name: /account menu/i })).toBeInTheDocument()
  })

  it('shows an annotations error with retry while activities still load', async () => {
    const user = userEvent.setup()
    let annotationCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(fetchUrl(input))
        if (url.pathname === '/api/calendar/activities/') {
          return jsonResponse(sampleActivities)
        }
        if (url.pathname === '/api/calendar/annotations/') {
          annotationCalls += 1
          if (annotationCalls === 1) {
            return jsonResponse({ detail: 'Annotation retrieval failed.', code: 'server_error' }, 500)
          }
          return jsonResponse(sampleAnnotations)
        }
        if (url.pathname === '/api/me/profile/') {
          return jsonResponse({ avatar_url: null })
        }
        return jsonResponse({ detail: 'Not found.' }, 404)
      }),
    )

    render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByText('2 activities')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/annotation retrieval failed/i)
    await user.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => {
      expect(screen.getByText('Labor Day')).toBeInTheDocument()
    })
  })

  it('stacks overlapping multi-day activities in separate lanes', async () => {
    const overlapping: CalendarActivitiesResponse = {
      count: 2,
      results: [
        {
          id: 'a1',
          title: 'Great Prosser Balloon Rally',
          start_date: '2026-09-03',
          end_date: '2026-09-09',
          campaign_code: 'C5-M9-Y26',
          activity_type: 'promotion',
        },
        {
          id: 'a3',
          title: 'Labor Day promo',
          start_date: '2026-09-04',
          end_date: '2026-09-08',
          campaign_code: 'C9-M9-Y26',
          activity_type: 'promotion',
        },
      ],
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(fetchUrl(input))
        if (url.pathname === '/api/calendar/activities/') {
          return jsonResponse(overlapping)
        }
        if (url.pathname === '/api/calendar/annotations/') {
          return jsonResponse(sampleAnnotations)
        }
        if (url.pathname === '/api/me/profile/') {
          return jsonResponse({ avatar_url: null })
        }
        return jsonResponse({ detail: 'Not found.' }, 404)
      }),
    )

    const { container } = render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('Great Prosser Balloon Rally')
    expect(screen.getByText('Labor Day promo')).toBeInTheDocument()
    const lane = container.querySelector('.wc-span-lane') as HTMLElement | null
    expect(lane).not.toBeNull()
    expect(Number.parseInt(lane!.style.height, 10)).toBeGreaterThan(44)
  })

  it('navigates to the previous week', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <WeekCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('2 activities')
    await user.click(screen.getByRole('button', { name: /previous week/i }))
    await waitFor(() => {
      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>
      const activityUrl = fetchMock.mock.calls
        .map((call) => String(call[0]))
        .filter((url) => url.includes('/calendar/activities/'))
        .at(-1)
      expect(activityUrl).toContain('start=2026-08-24')
      expect(activityUrl).toContain('end=2026-08-30')
    })
  })
})