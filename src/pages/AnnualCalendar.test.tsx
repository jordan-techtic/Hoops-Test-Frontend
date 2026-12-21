import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  CalendarActivitiesResponse,
  CalendarActivityDetailResponse,
  CalendarAnnotationsResponse,
} from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { AnnualCalendar } from './AnnualCalendar'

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

function fetchUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input
  }
  if (input instanceof URL) {
    return input.href
  }
  return (input as Request).url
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

const sampleAnnotations: CalendarAnnotationsResponse = {
  observances: [{ id: '1', name: 'Labor Day', date: '2026-09-07' }],
  overlays: [],
}

const sampleDetail: CalendarActivityDetailResponse = {
  id: 'a2',
  title: 'Harvest newsletter teaser',
  start_date: '2026-09-03',
  end_date: null,
  campaign_code: 'C3-M9-Y26',
  activity_type: 'content',
  detail: {
    event: 'September campaign',
    event_cover_url: null,
    description: 'A short description for testing.',
    ab_testing: 'Disabled',
    disabled: null,
    active_subscribers: null,
    estimated_recipients: 1200,
    estimated_revenue: { amount: '500.5', currency: 'USD' },
    conversion_metric: { value: '12.5', unit: 'percent' },
  },
}

describe('AnnualCalendar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 8, 3))
    writeTokens('test-access', 'test-refresh')
    authState.signOut.mockReset()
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
          const start = url.searchParams.get('start')
          const end = url.searchParams.get('end')
          if (start === '2025-01-01' && end === '2025-12-31') {
            return jsonResponse({ count: 0, results: [] })
          }
          return jsonResponse(sampleActivities)
        }
        if (path === '/api/calendar/annotations/') {
          return jsonResponse(sampleAnnotations)
        }
        if (path === '/api/calendar/activities/a2/') {
          return jsonResponse(sampleDetail)
        }
        if (path === '/api/calendar/activities/a2') {
          return jsonResponse(sampleDetail)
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

  it('loads the current year and shows scheduled activities', async () => {
    render(
      <MemoryRouter>
        <AnnualCalendar />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: /annual calendar.*2026/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Harvest newsletter teaser')).toBeInTheDocument()
    expect(screen.getByText('Labor Day')).toBeInTheDocument()
  })

  it('navigates to another year and requests matching bounds', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnnualCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('Harvest newsletter teaser')
    await user.click(screen.getByRole('button', { name: /previous year/i }))
    await waitFor(() => {
      expect(screen.getByText(/no scheduled activities this year/i)).toBeInTheDocument()
    })
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>
    const activityUrl = fetchMock.mock.calls
      .map((call) => String(call[0]))
      .filter((url) => url.includes('/calendar/activities/'))
      .at(-1)
    expect(activityUrl).toContain('start=2025-01-01')
    expect(activityUrl).toContain('end=2025-12-31')
  })

  it('applies the Content filter and Clear action', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnnualCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('Harvest newsletter teaser')
    await user.click(screen.getByRole('button', { name: /^content$/i }))
    await waitFor(() => {
      expect(screen.queryByText('Great Prosser Balloon Rally')).not.toBeInTheDocument()
    })
    await user.click(screen.getByRole('button', { name: /clear/i }))
    await waitFor(() => {
      expect(screen.getAllByText('Great Prosser Balloon Rally').length).toBeGreaterThan(0)
    })
  })

  it('opens the overlay with formatted metrics and null fields omitted', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnnualCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('Harvest newsletter teaser')
    const buttons = screen.getAllByRole('button', { name: /harvest newsletter teaser/i })
    await user.click(buttons[0])

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: /harvest newsletter teaser/i })).toBeInTheDocument()
    expect(within(dialog).queryByText('63.17%')).not.toBeInTheDocument()
    expect(within(dialog).getByText('12.5%')).toBeInTheDocument()
    expect(within(dialog).getByText('$500.50')).toBeInTheDocument()
    expect(within(dialog).getByText('1,200')).toBeInTheDocument()
    expect(within(dialog).getByText('Active subscribers')).toBeInTheDocument()
    expect(within(dialog).getAllByText('Unavailable').length).toBeGreaterThan(0)
    expect(within(dialog).queryByText('Open rate')).not.toBeInTheDocument()
  })

  it('shows an annotations error with retry independently of activities', async () => {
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
        <AnnualCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('Harvest newsletter teaser')
    expect(screen.getByRole('alert')).toHaveTextContent(/annotation retrieval failed/i)
    await user.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => {
      expect(screen.getByText('Labor Day')).toBeInTheDocument()
    })
  })

  it('shows detail errors instead of an empty overlay', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(fetchUrl(input))
        if (url.pathname === '/api/calendar/activities/') {
          return jsonResponse(sampleActivities)
        }
        if (url.pathname === '/api/calendar/annotations/') {
          return jsonResponse(sampleAnnotations)
        }
        if (url.pathname.startsWith('/api/calendar/activities/')) {
          return jsonResponse({ detail: 'Activity retrieval failed.', code: 'server_error' }, 500)
        }
        if (url.pathname === '/api/me/profile/') {
          return jsonResponse({ avatar_url: null })
        }
        return jsonResponse({ detail: 'Not found.' }, 404)
      }),
    )

    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnnualCalendar />
      </MemoryRouter>,
    )

    await screen.findByText('Harvest newsletter teaser')
    await user.click(screen.getAllByRole('button', { name: /harvest newsletter teaser/i })[0])
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/retrieval failed/i)
  })

  it('distinguishes empty results from retrieval failures', async () => {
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
        <AnnualCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/retrieval failed/i)
    expect(screen.queryByText(/no scheduled activities this year/i)).not.toBeInTheDocument()
  })
})