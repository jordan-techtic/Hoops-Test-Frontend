import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from './client'
import {
  changeMyPassword,
  fetchMyProfile,
  fetchPasswordLastUpdated,
  patchMyProfile,
} from './profile'
import { readAccessToken, writeTokens } from '../auth/tokenStorage'

describe('profile API', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('loads the authenticated profile', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          first_name: 'Amy',
          last_name: 'Morse',
          email: 'amy.morse@calendarflow.io',
          phone: '',
          role: 'Admin',
          bio: '',
          avatar_url: null,
          organization_access: [],
          updated_at: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await fetchMyProfile()

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/profile/',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer access-token',
          Accept: 'application/json',
        }),
      }),
    )
  })

  it('patches profile fields with JSON body', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          first_name: 'Amelia',
          last_name: 'Morse',
          email: 'amy.morse@calendarflow.io',
          phone: '',
          role: 'Admin',
          bio: '',
          avatar_url: null,
          organization_access: [],
          updated_at: '2025-08-19T10:00:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await patchMyProfile({ first_name: 'Amelia' })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/profile/',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ first_name: 'Amelia' }),
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('reads password metadata from the last-updated endpoint', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ last_changed_at: '2025-08-18T12:00:00.000Z' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await fetchPasswordLastUpdated()

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/password/last-updated/',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('posts password change and stores refreshed tokens', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: 'Password changed.',
          access: 'new-access',
          refresh: 'new-refresh',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await changeMyPassword({
      current_password: 'old',
      new_password: 'new-pass',
      confirm_password: 'new-pass',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/password/',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          current_password: 'old',
          new_password: 'new-pass',
          confirm_password: 'new-pass',
        }),
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    )
  })

  it('does not store password-change tokens after the session changes', async () => {
    const fetchMock = vi.mocked(fetch)
    let resolvePost!: (value: Response) => void
    const postPending = new Promise<Response>((resolve) => {
      resolvePost = resolve
    })
    fetchMock.mockImplementationOnce(() => postPending)

    const changePromise = changeMyPassword({
      current_password: 'old',
      new_password: 'new-pass',
      confirm_password: 'new-pass',
    })

    logoutLocal()
    writeTokens('kept-access', 'kept-refresh')

    resolvePost(
      new Response(
        JSON.stringify({
          detail: 'Password changed.',
          access: 'stale-access',
          refresh: 'stale-refresh',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await changePromise
    expect(readAccessToken()).toBe('kept-access')
  })
})