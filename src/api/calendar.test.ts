import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildCalendarActivitiesPath,
  buildCalendarAnnotationsPath,
  fetchCalendarActivities,
  fetchCalendarAnnotations,
} from './calendar'

vi.mock('../config/env', () => ({
  isDesignPreview: () => false,
  getApiBaseUrl: () => 'http://127.0.0.1:8000',
  getApiRoot: () => 'http://127.0.0.1:8000/api',
}))

describe('calendar API paths', () => {
  it('builds activities query string', () => {
    expect(
      buildCalendarActivitiesPath({ start: '2026-09-01', end: '2026-09-07' }),
    ).toBe('/calendar/activities/?start=2026-09-01&end=2026-09-07')
    expect(
      buildCalendarActivitiesPath({
        start: '2026-09-01',
        end: '2026-09-07',
        activity_type: 'content',
      }),
    ).toBe('/calendar/activities/?start=2026-09-01&end=2026-09-07&activity_type=content')
  })

  it('builds annotations query string', () => {
    expect(
      buildCalendarAnnotationsPath({ start_date: '2026-09-01', end_date: '2026-09-07' }),
    ).toBe('/calendar/annotations/?start_date=2026-09-01&end_date=2026-09-07')
  })
})

describe('calendar API fetch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetches activities', async () => {
    const payload = { count: 1, results: [] }
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(
      fetchCalendarActivities({ start: '2026-09-01', end: '2026-09-07' }),
    ).resolves.toEqual(payload)
  })

  it('fetches annotations', async () => {
    const payload = { observances: [], overlays: [] }
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(
      fetchCalendarAnnotations({ start_date: '2026-09-01', end_date: '2026-09-07' }),
    ).resolves.toEqual(payload)
  })
})