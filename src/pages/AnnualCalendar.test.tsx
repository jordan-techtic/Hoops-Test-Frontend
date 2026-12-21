import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import type { CalendarActivitiesResponse, CalendarActivityDetailResponse } from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { AnnualCalendar } from './AnnualCalendar'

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

const listPayload: CalendarActivitiesResponse = {
  count: 1,
  results: [
    {
      id: 'act-1',
      title: 'Great Prosser Balloon Rally',
      start_date: '2026-09-03',
      end_date: '2026-09-09',
      campaign_code: 'C3-M9-Y26',
      activity_type: 'promotion',
    },
  ],
}

const detailPayload: CalendarActivityDetailResponse = {
  id: 'act-1',
  title: 'Great Prosser Balloon Rally',
  start_date: '2026-09-03',
  end_date: '2026-09-09',
  campaign_code: 'C3-M9-Y26',
  activity_type: 'promotion',
  detail: {
    event: 'Event',
    event_cover_url: null,
    description: 'Balloon rally coverage.',
    ab_testing: 'Disabled',
    disabled: null,
    active_subscribers: null,
    estimated_recipients: 1000,
    estimated_revenue: { amount: '1200.50', currency: 'USD' },
    conversion_metric: { value: '12.5', unit: 'percent' },
  },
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

function renderPage() {
  return render(
    <MemoryRouter>
      <AnnualCalendar />
    </MemoryRouter>,
  )
}

describe('AnnualCalendar', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    writeTokens('access', 'refresh')
  })

  afterEach(() => {
    logoutLocal()
    vi.unstubAllGlobals()
  })

  it('loads the current year and shows activities', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/me/profile/')) {
        return jsonResponse(profilePayload)
      }
      if (url.includes('/calendar/activities/') && url.includes('?')) {
        expect(url).toContain('start=')
        expect(url).toContain('-01-01')
        expect(url).toContain('-12-31')
        return jsonResponse(listPayload)
      }
      if (url.includes('/calendar/annotations/')) {
        return jsonResponse({
          observances: [{ id: '1', name: 'Christmas', date: '2026-12-25' }],
          overlays: [
            {
              id: 'ov',
              label: 'World Cup',
              color: '#76AB55',
              start_date: '2026-01-01',
              end_date: '2026-12-31',
            },
          ],
        })
      }
      return jsonResponse({}, 404)
    })

    renderPage()

    expect(await screen.findByText(/2025-2026|2024-2025/)).toBeInTheDocument()
    expect(screen.getAllByText('Great Prosser Balloon Rally').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('World Cup')).toBeInTheDocument()
  })

  it('opens overlay with detail values and formats metrics', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/me/profile/')) {
        return jsonResponse(profilePayload)
      }
      if (url.includes('/calendar/activities/') && url.includes('?')) {
        return jsonResponse(listPayload)
      }
      if (url.includes('/calendar/activities/act-1/')) {
        return jsonResponse(detailPayload)
      }
      if (url.includes('/calendar/annotations/')) {
        return jsonResponse({ observances: [], overlays: [] })
      }
      return jsonResponse({}, 404)
    })

    renderPage()
    const cards = await screen.findAllByRole('button', { name: /great prosser balloon rally/i })
    await user.click(cards[0]!)

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Event')).toBeInTheDocument()
    expect(screen.getByText('Balloon rally coverage.')).toBeInTheDocument()
    expect(screen.getByText('12.5%')).toBeInTheDocument()
    expect(screen.getByText('$1,200.50')).toBeInTheDocument()
    expect(screen.getByText('1,000')).toBeInTheDocument()
  })

  it('shows detail error instead of empty overlay', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/me/profile/')) {
        return jsonResponse(profilePayload)
      }
      if (url.includes('/calendar/activities/') && url.includes('?')) {
        return jsonResponse(listPayload)
      }
      if (url.includes('/calendar/activities/act-1/')) {
        return jsonResponse(
          { detail: 'Activity detail retrieval failed.', code: 'server_error' },
          500,
        )
      }
      if (url.includes('/calendar/annotations/')) {
        return jsonResponse({ observances: [], overlays: [] })
      }
      return jsonResponse({}, 404)
    })

    renderPage()
    const cards = await screen.findAllByRole('button', { name: /great prosser balloon rally/i })
    await user.click(cards[0]!)
    expect(await screen.findByRole('alert')).toHaveTextContent(/retrieval failed/i)
  })

  it('applies content filter to list request', async () => {
    const user = userEvent.setup()
    const requested: string[] = []
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/calendar/activities/')) {
        requested.push(url)
      }
      if (url.includes('/me/profile/')) {
        return jsonResponse(profilePayload)
      }
      if (url.includes('/calendar/activities/') && url.includes('?')) {
        return jsonResponse({ count: 0, results: [] })
      }
      if (url.includes('/calendar/annotations/')) {
        return jsonResponse({ observances: [], overlays: [] })
      }
      return jsonResponse({}, 404)
    })

    renderPage()
    await screen.findByText(/marketing calendar/i)
    await user.click(screen.getByRole('button', { name: /^content$/i }))
    await waitFor(() =>
      expect(requested.some((url) => url.includes('activity_type=content'))).toBe(true),
    )
  })
})