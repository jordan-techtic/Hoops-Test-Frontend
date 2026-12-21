import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MyProfilePage } from './MyProfilePage'
import { logoutLocal } from '../api/client'
import { writeTokens } from '../auth/tokenStorage'

const profilePayload = {
  first_name: 'Amy',
  last_name: 'Morse',
  email: 'amy.morse@calendarflow.io',
  phone: '+01 54545 45454',
  role: 'Senior Campaign Lead',
  bio: '',
  avatar_url: null,
  organization_access: [{ name: 'Enterprise Partner' }],
  updated_at: '2025-08-15T10:00:00.000Z',
}

const passwordMeta = { last_changed_at: '2025-08-18T12:00:00.000Z' }

vi.mock('../auth/authStore', () => ({
  useAuthStore: (selector: (state: { signOut: () => void }) => unknown) =>
    selector({ signOut: vi.fn() }),
}))

function mockFetchSequence(
  handlers: Array<(input: RequestInfo | URL, init?: RequestInit) => Response | Promise<Response>>,
) {
  const fetchMock = vi.mocked(fetch)
  for (const handler of handlers) {
    fetchMock.mockImplementationOnce(async (input, init) => handler(input, init))
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <MyProfilePage />
    </MemoryRouter>,
  )
}

describe('MyProfilePage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeAccessTokenForTests()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('shows loading then profile details', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
    ])

    renderPage()

    expect(screen.getByText(/loading profile/i)).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeInTheDocument()
    expect(screen.getByText('Amy Morse')).toBeInTheDocument()
    expect(screen.getByText('amy.morse@calendarflow.io')).toBeInTheDocument()
    expect(screen.getByText('Enterprise Partner')).toBeInTheDocument()
    expect(screen.getByText(/last updated .+ ago\./i)).toBeInTheDocument()
  })

  it('shows profile when only password metadata loading fails', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse({ detail: 'Unavailable.', code: 'server_error' }, 500),
    ])

    renderPage()

    expect(await screen.findByText('Amy Morse')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Unavailable.')
  })

  it('shows password-change success even if metadata refresh fails', async () => {
    const user = userEvent.setup()

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
      () =>
        jsonResponse({
          detail: 'Password changed.',
          access: 'new-access',
          refresh: 'new-refresh',
        }),
      () => jsonResponse({ detail: 'Unavailable.', code: 'server_error' }, 500),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    await user.type(screen.getByLabelText(/current password/i), 'old')
    await user.type(screen.getByLabelText(/^new password/i), 'new-pass')
    await user.type(screen.getByLabelText(/confirm password/i), 'new-pass')
    await user.click(screen.getByRole('button', { name: /change password/i }))

    expect(await screen.findByText('Password changed.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Unavailable.')
  })

  it('saves profile when stored email is empty and unchanged', async () => {
    const user = userEvent.setup()
    const emptyEmailProfile = { ...profilePayload, email: '' }
    const updated = { ...emptyEmailProfile, first_name: 'Amelia' }

    mockFetchSequence([
      () => jsonResponse(emptyEmailProfile),
      () => jsonResponse(passwordMeta),
      () => jsonResponse(updated),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    await user.clear(screen.getByLabelText(/first name/i))
    await user.type(screen.getByLabelText(/first name/i), 'Amelia')
    await user.click(screen.getByRole('button', { name: /^save$/i }))

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument()
  })

  it('shows a load error without profile content', async () => {
    mockFetchSequence([
      () => jsonResponse({ detail: 'Profile retrieval failed.', code: 'server_error' }, 500),
      () => jsonResponse(passwordMeta),
    ])

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Profile retrieval failed.')
    expect(screen.queryByText('Amy Morse')).not.toBeInTheDocument()
  })

  it('shows role as read-only in the edit form', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    expect(screen.queryByRole('textbox', { name: /^role$/i })).not.toBeInTheDocument()
    const editForm = document.getElementById('edit-profile-form')
    expect(editForm).not.toBeNull()
    expect(within(editForm!).getByText('Senior Campaign Lead')).toBeInTheDocument()
  })

  it('saves profile changes', async () => {
    const user = userEvent.setup()
    const updated = { ...profilePayload, first_name: 'Amelia' }

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
      () => jsonResponse(updated),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    await user.clear(screen.getByLabelText(/first name/i))
    await user.type(screen.getByLabelText(/first name/i), 'Amelia')
    await user.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => {
      expect(screen.getByText('Profile saved.')).toBeInTheDocument()
    })
    expect(screen.getByDisplayValue('Amelia')).toBeInTheDocument()
  })

  it('keeps entered values when email validation fails', async () => {
    const user = userEvent.setup()

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    const emailField = screen.getByLabelText(/email address/i)
    await user.clear(emailField)
    await user.type(emailField, 'not-an-email')
    await user.click(screen.getByRole('button', { name: /^save$/i }))

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByDisplayValue('not-an-email')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Morse')).toBeInTheDocument()
  })

  it('masks password fields and validates matching passwords', async () => {
    const user = userEvent.setup()

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    const current = screen.getByLabelText(/current password/i)
    const next = screen.getByLabelText(/^new password/i)
    const confirm = screen.getByLabelText(/confirm password/i)

    expect(current).toHaveAttribute('type', 'password')
    expect(next).toHaveAttribute('type', 'password')
    expect(confirm).toHaveAttribute('type', 'password')

    await user.type(current, 'old')
    await user.type(next, 'new-pass')
    await user.type(confirm, 'different')
    await user.click(screen.getByRole('button', { name: /change password/i }))

    expect(
      await screen.findByText(/new password and confirmation must match/i),
    ).toBeInTheDocument()
  })

  it('shows API errors for password change without clearing profile edits', async () => {
    const user = userEvent.setup()

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(passwordMeta),
      () =>
        jsonResponse(
          { detail: 'current_password: Incorrect password.', code: 'invalid' },
          400,
        ),
    ])

    renderPage()
    await screen.findByDisplayValue('Amy')

    await user.clear(screen.getByLabelText(/first name/i))
    await user.type(screen.getByLabelText(/first name/i), 'Edited')
    await user.type(screen.getByLabelText(/current password/i), 'wrong')
    await user.type(screen.getByLabelText(/^new password/i), 'new-pass')
    await user.type(screen.getByLabelText(/confirm password/i), 'new-pass')
    await user.click(screen.getByRole('button', { name: /change password/i }))

    expect(await screen.findByText(/incorrect password/i)).toBeInTheDocument()
    expect(screen.getByDisplayValue('Edited')).toBeInTheDocument()
  })
})

function writeAccessTokenForTests() {
  writeTokens('test-access', 'test-refresh')
}