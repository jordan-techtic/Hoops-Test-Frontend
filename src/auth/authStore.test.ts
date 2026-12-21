import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import { writeTokens } from './tokenStorage'
import { useAuthStore } from './authStore'

describe('authStore', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    useAuthStore.setState({
      status: 'unknown',
      user: null,
      canManageUsers: false,
      permissionsResolved: false,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('stays unauthenticated when the manage-users probe returns 401', async () => {
    writeTokens('access-token', 'refresh-token')
    const fetchMock = vi.mocked(fetch)

    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ authenticated: true, user_id: 1, username: 'demo' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(new Response('', { status: 401 }))

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('rejects sign-in when authentication status cannot be loaded', async () => {
    const fetchMock = vi.mocked(fetch)

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access: 'access-token', refresh: 'refresh-token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Service unavailable.', code: 'server_error' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    await expect(useAuthStore.getState().signIn('demo', 'secret')).rejects.toMatchObject({
      status: 503,
    })
    expect(useAuthStore.getState().status).toBe('unauthenticated')
  })

  it('keeps the session when manage-users probe fails transiently', async () => {
    writeTokens('access-token', 'refresh-token')
    const fetchMock = vi.mocked(fetch)

    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ authenticated: true, user_id: 1, username: 'demo' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Server error.', code: 'server_error' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().user?.username).toBe('demo')
    expect(useAuthStore.getState().permissionsResolved).toBe(false)
    expect(useAuthStore.getState().canManageUsers).toBe(false)
  })
})