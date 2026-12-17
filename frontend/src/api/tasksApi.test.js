import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getApiPrefix } from '../config/env.js'
import { API_PATHS } from './paths.js'
import { deleteTask, listTasks } from './tasksApi.js'

describe('listTasks', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('GETs the task list without a status query when unfiltered', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await listTasks()

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe(`${getApiPrefix()}${API_PATHS.tasks.list}`)
  })

  it('GETs the task list with a status query when filtered', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await listTasks({ status: 'done' })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe(`${getApiPrefix()}${API_PATHS.tasks.list}?status=done`)
  })
})

describe('deleteTask', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('DELETEs the task detail endpoint and accepts 204 No Content', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await deleteTask(42)

    expect(result).toBeNull()
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${getApiPrefix()}${API_PATHS.tasks.detail(42)}`)
    expect(init?.method).toBe('DELETE')
  })

  it('surfaces API errors from failed deletions', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: 'User does not have permission to delete tasks.',
          code: 'permission_denied',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteTask(42)).rejects.toMatchObject({
      status: 403,
      detail: 'User does not have permission to delete tasks.',
    })
  })
})