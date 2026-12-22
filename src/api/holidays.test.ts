import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import { logoutLocal } from './client'
import { ApiError } from './errors'
import {
  buildHolidaysListPath,
  createHoliday,
  deleteHoliday,
  fetchHolidaysList,
  importHolidaysCsv,
  patchHoliday,
  patchHolidayStatus,
} from './holidays'

describe('holidays API', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('builds list URLs with a trailing slash', () => {
    expect(buildHolidaysListPath()).toBe('/management/holidays/')
    expect(buildHolidaysListPath({ page: 1 })).toBe('/management/holidays/')
    expect(buildHolidaysListPath({ page: 2, search: 'Labor' })).toBe(
      '/management/holidays/?search=Labor&page=2',
    )
  })

  it('loads the paginated holiday list', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [],
          total: 0,
          page: 1,
          page_size: 6,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await fetchHolidaysList({ page: 1 })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/management/holidays/',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('creates a holiday', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 20,
          name: 'Founders Day',
          start_date: '2026-03-01',
          end_date: '2026-03-01',
          status: true,
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await createHoliday({
      name: 'Founders Day',
      start_date: '2026-03-01',
      end_date: '2026-03-01',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/management/holidays/',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Founders Day',
          start_date: '2026-03-01',
          end_date: '2026-03-01',
        }),
      }),
    )
  })

  it('surfaces field errors from create', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          errors: { end_date: ['End date cannot be earlier than the start date.'] },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(
      createHoliday({ name: 'X', start_date: '2026-01-10', end_date: '2026-01-01' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'invalid',
      fieldErrors: { end_date: ['End date cannot be earlier than the start date.'] },
    })
  })

  it('patches, toggles status, and deletes by id', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 1,
            name: 'Updated',
            start_date: '2026-01-01',
            end_date: '2026-01-02',
            status: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 1, status: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await patchHoliday(1, { name: 'Updated' })
    await patchHolidayStatus(1, { status: false })
    await deleteHoliday(1)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://127.0.0.1:8000/api/management/holidays/1/')
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/holidays/1/status/',
    )
    expect(fetchMock.mock.calls[2]?.[0]).toBe('http://127.0.0.1:8000/api/management/holidays/1/')
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: 'DELETE' })
  })

  it('uploads a CSV without forcing JSON content type', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ imported_count: 2 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const file = new File(['name,start_date,end_date,status\n'], 'holidays.csv', {
      type: 'text/csv',
    })
    await importHolidaysCsv(file)

    const init = fetchMock.mock.calls[0]?.[1]
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/holidays/import/',
    )
    expect(init?.body).toBeInstanceOf(FormData)
    const headers = init?.headers as Record<string, string> | undefined
    expect(headers?.['Content-Type']).toBeUndefined()
  })

  it('surfaces CSV row errors', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          row_errors: [{ row: 2, field: 'start_date', message: 'Enter a valid date.' }],
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const file = new File(['bad'], 'holidays.csv', { type: 'text/csv' })
    try {
      await importHolidaysCsv(file)
      throw new Error('expected import to fail')
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(ApiError)
      expect(error).toMatchObject({
        status: 400,
        rowErrors: [{ row: 2, field: 'start_date', message: 'Enter a valid date.' }],
      })
    }
  })
})
