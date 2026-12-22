import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import type { CategoriesListResponse, CategoryRow } from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { ManageCategories } from './ManageCategories'

const profilePayload = {
  first_name: 'Amy',
  last_name: 'Morse',
  email: 'amy.morse@calendarflow.io',
  phone: '',
  role: 'Admin',
  bio: '',
  avatar_url: null,
  organization_access: [],
  updated_at: null,
}

const page1Rows: CategoryRow[] = [
  {
    id: 1,
    name: 'Promotions',
    description: 'Email, SMS, and other promotional sends',
    status: true,
    created_date: '2026-08-12T00:00:00Z',
  },
  {
    id: 2,
    name: 'Content',
    description: 'Blog posts, social posts, and other content',
    status: true,
    created_date: '2026-08-15T00:00:00Z',
  },
  {
    id: 3,
    name: 'Focuses',
    description: 'Product and seasonal campaign focuses',
    status: true,
    created_date: '2026-08-20T00:00:00Z',
  },
  {
    id: 4,
    name: 'Archived',
    description: 'Inactive category kept for existing records',
    status: false,
    created_date: '2026-08-01T00:00:00Z',
  },
  {
    id: 5,
    name: 'Retail',
    description: 'In-store and pop-up promotions',
    status: true,
    created_date: '2026-08-21T00:00:00Z',
  },
  {
    id: 6,
    name: 'Partnerships',
    description: 'Co-branded and partner campaigns',
    status: true,
    created_date: '2026-08-22T00:00:00Z',
  },
]

const listPage1: CategoriesListResponse = {
  results: page1Rows,
  total: 12,
  page: 1,
  page_size: 6,
}

const listPage2: CategoriesListResponse = {
  results: [
    {
      id: 7,
      name: 'Events',
      description: 'Tastings, fairs, and live events',
      status: true,
      created_date: '2026-08-23T00:00:00Z',
    },
  ],
  total: 12,
  page: 2,
  page_size: 6,
}

const emptyList: CategoriesListResponse = {
  results: [],
  total: 0,
  page: 1,
  page_size: 6,
}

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
      <ManageCategories />
    </MemoryRouter>,
  )
}

function isCategoriesList(url: string) {
  return url.includes('/management/categories') && !url.includes('/status')
}

describe('ManageCategories', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    logoutLocal()
    writeTokens('test-access', 'test-refresh')
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    logoutLocal()
  })

  it('shows loading then category rows from the API', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()

    expect(screen.getByText(/loading categories/i)).toBeInTheDocument()
    expect(await screen.findByText('Promotions')).toBeInTheDocument()
    expect(screen.getByText('Email, SMS, and other promotional sends')).toBeInTheDocument()
    expect(screen.getByText('Content')).toBeInTheDocument()
    expect(screen.getByText('Blog posts, social posts, and other content')).toBeInTheDocument()
    expect(screen.getByText('Focuses')).toBeInTheDocument()
    expect(screen.getByText('Product and seasonal campaign focuses')).toBeInTheDocument()
    expect(screen.getByText('Showing 1-6 of 12 categories')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Category Name' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Description' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Created Date' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Category' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'oPEN CALANDER' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Filter categories...')).toBeInTheDocument()
  })

  it('shows list error without an empty-list message', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse({ detail: 'Category list retrieval failed.', code: 'server_error' }, 500),
    ])

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Category list retrieval failed.')
    expect(screen.queryByText(/no categories/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Promotions')).not.toBeInTheDocument()
  })

  it('shows empty search results separately from errors', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(emptyList)])

    renderPage()

    expect(await screen.findByText(/no categories have been added yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 0-0 of 0 categories')).toBeInTheDocument()
  })

  it('searches categories and resets to page one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('search=')) {
        return jsonResponse({
          ...emptyList,
          results: [page1Rows[0]],
          total: 1,
        })
      }
      if (url.includes('/me/profile')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse(listPage1)
    })

    await user.type(screen.getByPlaceholderText(/filter categories/i), 'Promo')
    await vi.advanceTimersByTimeAsync(350)

    await waitFor(() => {
      expect(screen.queryByText('Content')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Promotions')).toBeInTheDocument()
  })

  it('paginates with Prev disabled on the first page', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled()

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('page=2')) {
        return jsonResponse(listPage2)
      }
      if (url.includes('/me/profile')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: '2' }))
    expect(await screen.findByText('Events')).toBeInTheDocument()
    expect(screen.getByText('Showing 7-12 of 12 categories')).toBeInTheDocument()
    expect(screen.queryByText('Promotions')).not.toBeInTheDocument()
  })

  it('keeps the current page when a page request fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('page=2')) {
        return jsonResponse({ detail: 'Category list retrieval failed.', code: 'server_error' }, 500)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: '2' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Category list retrieval failed.')
    expect(screen.queryByText('Events')).not.toBeInTheDocument()
    expect(screen.queryByText(/no categories/i)).not.toBeInTheDocument()
  })

  it('blocks a blank name without creating a category', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    await user.click(screen.getByRole('button', { name: 'Add Category' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByText(/enter a category name/i)).toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false)
  })

  it('creates a category and refreshes the list', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)
    const created: CategoryRow = {
      id: 20,
      name: 'Wholesale',
      description: 'Trade communications',
      status: true,
      created_date: '2026-08-29T00:00:00Z',
    }

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST' && /\/management\/categories\/?$/.test(url)) {
        return jsonResponse(created, 201)
      }
      if (isCategoriesList(url)) {
        return jsonResponse({
          ...listPage1,
          results: [created, ...page1Rows.slice(0, 5)],
          total: 13,
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Add Category' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/category name/i), 'Wholesale')
    await user.type(within(dialog).getByLabelText(/description/i), 'Trade communications')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Wholesale was added.')
    expect(await screen.findByText('Wholesale')).toBeInTheDocument()
  })

  it('shows field errors from the create API without closing the dialog', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    fetchMock.mockImplementation(async (_input, init) => {
      if (init?.method === 'POST') {
        return jsonResponse({ errors: { name: ['This field may not be blank.'] } }, 400)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Category' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/category name/i), 'X')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByText('This field may not be blank.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('edits a category and reflects the saved name', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'PATCH' && /\/categories\/1\/?$/.test(url)) {
        return jsonResponse({
          ...page1Rows[0],
          name: 'Promotions updated',
        })
      }
      if (isCategoriesList(url)) {
        return jsonResponse({
          ...listPage1,
          results: [{ ...page1Rows[0], name: 'Promotions updated' }, ...page1Rows.slice(1)],
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Edit Promotions' }))
    const dialog = await screen.findByRole('dialog')
    const nameInput = within(dialog).getByLabelText(/category name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Promotions updated')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Promotions updated')).toBeInTheDocument()
  })

  it('rolls back the status switch when the change fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
      () => jsonResponse({ detail: 'Category not found.', code: 'not_found' }, 404),
    ])

    renderPage()
    await screen.findByText('Promotions')

    const activeSwitch = screen.getByRole('switch', { name: /promotions active/i })
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
    await user.click(activeSwitch)

    expect(await screen.findByRole('alert')).toHaveTextContent('Category not found.')
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
  })

  it('saves a status switch and keeps it when list refresh fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/status') && init?.method === 'PATCH') {
        return jsonResponse({ id: 1, status: false })
      }
      if (isCategoriesList(url)) {
        return jsonResponse({ detail: 'Category list retrieval failed.', code: 'server_error' }, 500)
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('switch', { name: /promotions active/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Category turned off.')
    expect(screen.getByRole('switch', { name: /promotions inactive/i })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByText('Promotions')).toBeInTheDocument()
    expect(screen.getByText(/category list could not be refreshed/i)).toBeInTheDocument()
  })

  it('requires delete confirmation and removes only the selected category', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Retail')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      if (isCategoriesList(url)) {
        return jsonResponse({
          ...listPage1,
          results: page1Rows.filter((row) => row.id !== 5),
          total: 11,
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Delete Retail' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Delete Retail?')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.queryByText('Retail')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Promotions')).toBeInTheDocument()
  })

  it('leaves the row in place when a referenced deletion is blocked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Promotions')

    vi.mocked(fetch).mockImplementation(async (_input, init) => {
      if (init?.method === 'DELETE') {
        return jsonResponse(
          { detail: 'This category is in use and cannot be deleted.', code: 'conflict' },
          409,
        )
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Delete Promotions' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This category is in use and cannot be deleted.',
    )
    expect(screen.getByText('Promotions')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
