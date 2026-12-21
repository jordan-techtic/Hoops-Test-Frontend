import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import {
  buildCalendarActivitiesPath,
  buildCalendarAnnotationsPath,
  fetchCalendarActivities,
} from './calendar'
import type { CalendarActivitiesResponse } from './types'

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
})