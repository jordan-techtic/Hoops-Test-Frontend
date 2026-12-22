import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import { logoutLocal } from './client'
import {
  buildActivityTypesListPath,
  createActivityType,
  deleteActivityType,
  fetchActivityTypesList,
  patchActivityType,
  patchActivityTypeStatus,
} from './activityTypes'
import { buildCategoriesListPath, fetchAllActiveCategories, fetchCategoriesList } from './categories'

describe('activity types API', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('builds slashless list URLs', () => {
    expect(buildActivityTypesListPath()).toBe('/management/activity-types')
    expect(buildActivityTypesListPath({ page: 1 })).toBe('/management/activity-types')
    expect(buildActivityTypesListPath({ page: 2, search: 'Blog' })).toBe(
      '/management/activity-types?search=Blog&page=2',
    )
  })

  it('builds slashless category list URLs with active_only', () => {
    expect(buildCategoriesListPath()).toBe('/management/categories')
    expect(buildCategoriesListPath({ active_only: true, page: 2 })).toBe(
      '/management/categories?active_only=true&page=2',
    )
  })

  it('loads the paginated activity type list', async () => {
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

    await fetchActivityTypesList({ page: 1 })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/management/activity-types',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('creates an activity type', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 20,
          name: 'Launch',
          description: 'Notes',
          icon: 'e-learning',
          color: '#A01028',
          category_id: 1,
          category: { id: 1, name: 'Promotions' },
          status: true,
          created_date: '2026-09-22T00:00:00Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await createActivityType({
      name: 'Launch',
      description: 'Notes',
      icon: 'e-learning',
      color: '#A01028',
      category_id: 1,
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/management/activity-types',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Launch',
          description: 'Notes',
          icon: 'e-learning',
          color: '#A01028',
          category_id: 1,
        }),
      }),
    )
  })

  it('surfaces field errors from create', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ errors: { color: ['Enter a valid color.'] } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(
      createActivityType({
        name: 'X',
        description: '',
        icon: 'e-learning',
        color: 'nope',
        category_id: 1,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'invalid',
      fieldErrors: { color: ['Enter a valid color.'] },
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
            description: 'Notes',
            icon: 'envelope',
            color: '#0083BA',
            category_id: 1,
            category: { id: 1, name: 'Promotions' },
            status: true,
            created_date: '2026-09-10T00:00:00Z',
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

    await patchActivityType(1, { name: 'Updated' })
    await patchActivityTypeStatus(1, { status: false })
    await deleteActivityType(1)

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/activity-types/1',
    )
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/activity-types/1/status',
    )
    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/activity-types/1',
    )
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: 'DELETE' })
  })

  it('fetches every page of active categories', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 1,
                name: 'Promotions',
                description: '',
                status: true,
                created_date: '2026-09-01T00:00:00Z',
              },
            ],
            page: 1,
            page_size: 1,
            total: 2,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 2,
                name: 'Content',
                description: '',
                status: true,
                created_date: '2026-09-01T00:00:00Z',
              },
            ],
            page: 2,
            page_size: 1,
            total: 2,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const rows = await fetchAllActiveCategories()
    expect(rows.map((row) => row.name)).toEqual(['Promotions', 'Content'])
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/categories?active_only=true',
    )
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/categories?active_only=true&page=2',
    )
  })

  it('loads a categories page', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ results: [], total: 0, page: 1, page_size: 6 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    await fetchCategoriesList({ active_only: true })
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/categories?active_only=true',
    )
  })
})
