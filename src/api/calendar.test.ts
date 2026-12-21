import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import {
  buildCalendarActivitiesPath,
  buildCalendarActivityDetailPath,
  buildCalendarAnnotationsPath,
  fetchCalendarActivities,
  fetchCalendarActivityDetail,
} from './calendar'
import type { CalendarActivitiesResponse, CalendarActivityDetailResponse } from './types'

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
  getApiBaseUrl: () => 'http://127.0.0.1:8000',
  getApiRoot: () => 'http://127.0.0.1:8000/api',
}))

describe('calendar API', () => {
  beforeEach(() => {
    writeTokens('access-token', 'refresh-token')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const body: CalendarActivitiesResponse = {
          count: 1,
          results: [
            {
              id: 'activity-id',
              title: 'Activity title',
              start_date: '2026-09-01',
              end_date: '2026-09-13',
              campaign_code: 'C3-M9-Y26',
              activity_type: 'content',
            },
          ],
        }
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('builds activity query paths with optional content filter', () => {
    expect(buildCalendarActivitiesPath({ start: '2026-09-01', end: '2026-09-07' })).toBe(
      '/calendar/activities/?start=2026-09-01&end=2026-09-07',
    )
    expect(
      buildCalendarActivitiesPath({
        start: '2026-09-01',
        end: '2026-09-07',
        activity_type: 'content',
      }),
    ).toBe('/calendar/activities/?start=2026-09-01&end=2026-09-07&activity_type=content')
  })

  it('builds annotation query paths', () => {
    expect(
      buildCalendarAnnotationsPath({ start_date: '2026-09-01', end_date: '2026-09-07' }),
    ).toBe('/calendar/annotations/?start_date=2026-09-01&end_date=2026-09-07')
  })

  it('loads activities from the contract endpoint', async () => {
    const data = await fetchCalendarActivities({ start: '2026-09-01', end: '2026-09-07' })
    expect(data.count).toBe(1)
    expect(data.results[0]?.title).toBe('Activity title')
  })

  it('builds activity detail paths with encoded identifiers', () => {
    expect(buildCalendarActivityDetailPath('activity-id')).toBe('/calendar/activities/activity-id/')
    expect(buildCalendarActivityDetailPath('id/with/slash')).toBe(
      '/calendar/activities/id%2Fwith%2Fslash/',
    )
  })

  it('loads activity detail from the contract endpoint', async () => {
    const detailBody: CalendarActivityDetailResponse = {
      id: 'activity-id',
      title: 'Activity title',
      start_date: '2026-09-01',
      end_date: '2026-09-13',
      campaign_code: 'C3-M9-Y26',
      activity_type: 'content',
      detail: {
        event: null,
        event_cover_url: null,
        description: null,
        ab_testing: null,
        disabled: null,
        active_subscribers: null,
        estimated_recipients: null,
        estimated_revenue: null,
        conversion_metric: null,
      },
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(detailBody),
      ),
    )
    const data = await fetchCalendarActivityDetail('activity-id')
    expect(data.id).toBe('activity-id')
    expect(data.detail.description).toBeNull()
  })
})

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}