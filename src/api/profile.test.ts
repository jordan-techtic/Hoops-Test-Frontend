import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeTokens } from '../auth/tokenStorage'
import {
  changeMyPassword,
  getMyProfile,
  getPasswordLastUpdated,
  patchMyProfile,
} from './profile'

describe('profile API module', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    writeTokens('access-token', 'refresh-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('GETs the authenticated profile with a bearer token', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          first_name: 'A',
          last_name: 'B',
          email: 'a@example.com',
          phone: '',
          role: '',
          bio: '',
          avatar_url: null,
          organization_access: [],
          updated_at: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await getMyProfile()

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

  it('PATCHes partial profile updates', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          first_name: 'A',
          last_name: 'B',
          email: 'new@example.com',
          phone: '',
          role: '',
          bio: '',
          avatar_url: null,
          organization_access: [],
          updated_at: '2026-01-01T00:00:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await patchMyProfile({ email: 'new@example.com' })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/profile/',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ email: 'new@example.com' }),
      }),
    )
  })

  it('POSTs password change with the contract field names', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Password changed.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await changeMyPassword({
      current_password: 'old',
      new_password: 'new',
      confirm_password: 'new',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/password/',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          current_password: 'old',
          new_password: 'new',
          confirm_password: 'new',
        }),
      }),
    )
  })

  it('GETs password metadata from last-updated endpoint', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ last_changed_at: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const result = await getPasswordLastUpdated()

    expect(result.last_changed_at).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/me/password/last-updated/',
      expect.objectContaining({ method: 'GET' }),
    )
  })
})