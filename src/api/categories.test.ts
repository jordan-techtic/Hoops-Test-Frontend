import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import { logoutLocal } from './client'
import {
  createCategory,
  deleteCategory,
  fetchCategoriesList,
  patchCategory,
  patchCategoryStatus,
} from './categories'

describe('categories API mutations', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('creates a category', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 20,
          name: 'Wholesale',
          description: 'Trade communications',
          status: true,
          created_date: '2026-08-29T00:00:00Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await createCategory({ name: 'Wholesale', description: 'Trade communications' })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/management/categories/',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Wholesale', description: 'Trade communications' }),
      }),
    )
  })

  it('surfaces field errors from create', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ errors: { name: ['This field may not be blank.'] } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(createCategory({ name: '', description: '' })).rejects.toMatchObject({
      status: 400,
      code: 'invalid',
      fieldErrors: { name: ['This field may not be blank.'] },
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
            status: true,
            created_date: '2026-08-12T00:00:00Z',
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

    await patchCategory(1, { name: 'Updated' })
    await patchCategoryStatus(1, { status: false })
    await deleteCategory(1)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://127.0.0.1:8000/api/management/categories/1/')
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/categories/1/status/',
    )
    expect(fetchMock.mock.calls[2]?.[0]).toBe('http://127.0.0.1:8000/api/management/categories/1/')
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: 'DELETE' })
  })

  it('loads the paginated category list', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ results: [], total: 0, page: 1, page_size: 6 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    await fetchCategoriesList({ search: 'Promo', page: 2 })
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:8000/api/management/categories/?search=Promo&page=2',
    )
  })
})
