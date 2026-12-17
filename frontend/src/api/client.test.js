import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_PATHS } from './paths.js'
import { apiGet, apiPost } from './client.js'
import { clearTokens, setTokens } from '../auth/tokenStorage.js'
import { ApiError } from './errors.js'

describe('api client', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('POSTs JSON to token endpoint without auth header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ access: 'new-access', refresh: 'new-refresh' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const data = await apiPost(
      API_PATHS.auth.token,
      { username: 'u', password: 'p' },
      { auth: false, retryOnUnauthorized: false },
    )

    expect(data.access).toBe('new-access')
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/auth/token/')
    expect(init.method).toBe('POST')
    expect(init.headers.get('Authorization')).toBeNull()
    expect(JSON.parse(init.body)).toEqual({ username: 'u', password: 'p' })
  })

  it('attaches Bearer token and refreshes once on 401', async () => {
    setTokens({ access: 'old-access', refresh: 'refresh-token' })

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Expired', code: 'not_authenticated' }), {
          status: 401,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access: 'new-access' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'healthy', database: 'ok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const data = await apiGet(API_PATHS.health, { auth: true })

    expect(data.status).toBe('healthy')
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/auth/token/refresh/')
    expect(fetchMock.mock.calls[2][1].headers.get('Authorization')).toBe('Bearer new-access')
  })

  it('throws ApiError for failed requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Not found.', code: 'not_found' }), { status: 404 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    clearTokens()

    await expect(
      apiGet(API_PATHS.health, { auth: false, retryOnUnauthorized: false }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      code: 'not_found',
    })
    await expect(
      apiGet(API_PATHS.health, { auth: false, retryOnUnauthorized: false }),
    ).rejects.toBeInstanceOf(ApiError)
  })
})