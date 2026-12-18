import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  apiRequest,
  loginWithPassword,
  logoutLocal,
  resetRefreshQueue,
} from './client'
import { writeTokens } from '../auth/tokenStorage'

describe('api client', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    resetRefreshQueue()
    logoutLocal()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts credentials to the token endpoint without auth', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ access: 'access-1', refresh: 'refresh-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const tokens = await loginWithPassword('demo', 'secret')

    expect(tokens.access).toBe('access-1')
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/auth/token/',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ username: 'demo', password: 'secret' }),
      }),
    )
  })

  it('refreshes the access token after a 401 and retries once', async () => {
    writeTokens('expired', 'refresh-1')
    const fetchMock = vi.mocked(fetch)

    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access: 'access-2' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ authenticated: true, user_id: 1, username: 'demo' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const status = await apiRequest<{ username: string }>('/auth/status/')

    expect(status.username).toBe('demo')
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://127.0.0.1:8000/api/auth/token/refresh/')
  })

  it('surfaces API errors from non-2xx responses', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Not found.', code: 'not_found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(apiRequest('/missing/', { auth: false })).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
      message: 'Not found.',
    })
  })
})