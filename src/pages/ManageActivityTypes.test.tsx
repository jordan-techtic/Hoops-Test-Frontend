import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import type {
  ActivityTypeRow,
  ActivityTypesListResponse,
  CategoriesListResponse,
} from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { ManageActivityTypes } from './ManageActivityTypes'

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

const page1Rows: ActivityTypeRow[] = [
  {
    id: 1,
    name: 'Blog post',
    description: 'Publish URL or outline',
    icon: 'e-learning',
    color: '#A21D35',
    category_id: 1,
    category: { id: 1, name: 'Promotions' },
    status: true,
    created_date: '2026-09-10T00:00:00Z',
  },
  {
    id: 2,
    name: 'Email send',
    description: 'Email subject or audience notes',
    icon: 'envelope',
    color: '#0083BA',
    category_id: 1,
    category: { id: 1, name: 'Promotions' },
    status: true,
    created_date: '2026-09-12T00:00:00Z',
  },
  {
    id: 3,
    name: 'Product focus',
    description: 'Product or offer notes',
    icon: 'document',
    color: '#2A9D8F',
    category_id: 2,
    category: { id: 2, name: 'Content' },
    status: false,
    created_date: '2026-09-14T00:00:00Z',
  },
  {
    id: 4,
    name: 'Seasonal focus',
    description: 'Season or campaign notes',
    icon: 'comment',
    color: '#F4A261',
    category_id: 3,
    category: { id: 3, name: 'Focuses' },
    status: true,
    created_date: '2026-09-15T00:00:00Z',
  },
  {
    id: 5,
    name: 'SMS send',
    description: 'SMS copy or audience notes',
    icon: 'megaphone',
    color: '#E76F51',
    category_id: 3,
    category: { id: 3, name: 'Focuses' },
    status: true,
    created_date: '2026-09-18T00:00:00Z',
  },
  {
    id: 6,
    name: 'Social post',
    description: 'Channel or creative notes',
    icon: 'gamepad',
    color: '#E76F51',
    category_id: 2,
    category: { id: 2, name: 'Content' },
    status: false,
    created_date: '2026-09-20T00:00:00Z',
  },
]

const listPage1: ActivityTypesListResponse = {
  results: page1Rows,
  total: 34,
  page: 1,
  page_size: 6,
}

const listPage2: ActivityTypesListResponse = {
  results: [
    {
      id: 7,
      name: 'Campaign activity 7',
      description: 'Notes for activity 7',
      icon: 'e-learning',
      color: '#A21D35',
      category_id: 1,
      category: { id: 1, name: 'Promotions' },
      status: true,
      created_date: '2026-09-21T00:00:00Z',
    },
  ],
  total: 34,
  page: 2,
  page_size: 6,
}

const emptyList: ActivityTypesListResponse = {
  results: [],
  total: 0,
  page: 1,
  page_size: 6,
}

const categoriesList: CategoriesListResponse = {
  results: [
    {
      id: 1,
      name: 'Promotions',
      description: '',
      status: true,
      created_date: '2026-09-01T00:00:00Z',
    },
    {
      id: 2,
      name: 'Content',
      description: '',
      status: true,
      created_date: '2026-09-01T00:00:00Z',
    },
    {
      id: 3,
      name: 'Focuses',
      description: '',
      status: true,
      created_date: '2026-09-01T00:00:00Z',
    },
  ],
  total: 3,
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

function renderPage(initialEntries: string[] = ['/management/activity-types']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ManageActivityTypes />
    </MemoryRouter>,
  )
}

function isActivityTypesList(url: string) {
  return url.includes('/management/activity-types') && !url.includes('/status')
}

function isCategoriesList(url: string) {
  return url.includes('/management/categories')
}

describe('ManageActivityTypes', () => {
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

  it('shows loading then activity type rows from the API', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()

    expect(screen.getByText(/loading activity types/i)).toBeInTheDocument()
    expect(await screen.findByText('Blog post')).toBeInTheDocument()
    expect(screen.getByText('Publish URL or outline')).toBeInTheDocument()
    expect(screen.getByText('Email send')).toBeInTheDocument()
    expect(screen.getByText('Email subject or audience notes')).toBeInTheDocument()
    expect(screen.getByText('Product focus')).toBeInTheDocument()
    expect(screen.getByText('Product or offer notes')).toBeInTheDocument()
    expect(screen.getByText('Seasonal focus')).toBeInTheDocument()
    expect(screen.getByText('Season or campaign notes')).toBeInTheDocument()
    expect(screen.getByText('SMS send')).toBeInTheDocument()
    expect(screen.getByText('SMS copy or audience notes')).toBeInTheDocument()
    expect(screen.getByText('Social post')).toBeInTheDocument()
    expect(screen.getByText('Channel or creative notes')).toBeInTheDocument()
    expect(screen.getAllByText('Promotions').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Content').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Focuses').length).toBeGreaterThan(0)
    expect(screen.getByText('Showing 1-6 of 34 entries')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Activity Name' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Description' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Category' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Color' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Created Date' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Activity' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'oPEN CALANDER' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Filter activities...')).toBeInTheDocument()
  })

  it('renders nested category names and null activity fields without crashing', async () => {
    const mixedList: ActivityTypesListResponse = {
      results: [
        {
          id: 1,
          name: 'Blog post',
          description: 'Publish URL or outline',
          icon: 'e-learning',
          color: '#A21D35',
          category_id: 1,
          category: { id: 1, name: 'Promotions' },
          status: true,
          created_date: '2026-09-10T00:00:00Z',
        },
        {
          id: 2,
          name: 'Uncategorized send',
          description: null,
          icon: null,
          color: null,
          category_id: null,
          category: null,
          status: false,
          created_date: null,
        },
      ],
      total: 2,
      page: 1,
      page_size: 6,
    }
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(mixedList)])

    renderPage()

    expect(await screen.findByText('Blog post')).toBeInTheDocument()
    const blogRow = screen.getByText('Blog post').closest('tr')
    expect(blogRow).not.toBeNull()
    expect(within(blogRow as HTMLElement).getByText('Promotions')).toBeInTheDocument()
    expect(screen.getByText('Uncategorized send')).toBeInTheDocument()
    expect(screen.queryByText('[object Object]')).not.toBeInTheDocument()
  })

  it('shows list error without an empty-list message and offers retry', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () =>
        jsonResponse({ detail: 'Activity type list retrieval failed.', code: 'server_error' }, 500),
    ])

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Activity type list retrieval failed.',
    )
    expect(screen.queryByText(/no activity types/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Blog post')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('retries a failed list request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () =>
        jsonResponse({ detail: 'Activity type list retrieval failed.', code: 'server_error' }, 500),
    ])

    renderPage()
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument()

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/me/profile')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Blog post')).toBeInTheDocument()
  })

  it('shows empty search results separately from errors', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(emptyList)])

    renderPage()

    expect(await screen.findByText(/no activity types have been added yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 0-0 of 0 entries')).toBeInTheDocument()
  })

  it('searches activity types and resets to page one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('search=')) {
        return jsonResponse({
          ...emptyList,
          results: [page1Rows[1]],
          total: 1,
        })
      }
      if (url.includes('/me/profile')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse(listPage1)
    })

    await user.type(screen.getByPlaceholderText(/filter activities/i), 'Email')
    await vi.advanceTimersByTimeAsync(350)

    await waitFor(() => {
      expect(screen.queryByText('Blog post')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Email send')).toBeInTheDocument()
  })

  it('paginates with Prev disabled on the first page', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')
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
    expect(await screen.findByText('Campaign activity 7')).toBeInTheDocument()
    expect(screen.getByText('Showing 7-12 of 34 entries')).toBeInTheDocument()
    expect(screen.queryByText('Blog post')).not.toBeInTheDocument()
  })

  it('keeps the current page when a page request fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('page=2')) {
        return jsonResponse(
          { detail: 'Activity type list retrieval failed.', code: 'server_error' },
          500,
        )
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: '2' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Activity type list retrieval failed.',
    )
    expect(screen.queryByText('Campaign activity 7')).not.toBeInTheDocument()
    expect(screen.queryByText(/no activity types/i)).not.toBeInTheDocument()
  })

  it('opens the create panel and dismisses it without creating', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Create Activity Type' })).toBeInTheDocument()
    expect(within(dialog).getByText('Selected icon:')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Title')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Create Activity Type' })).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false)
  })

  it('blocks an empty title without creating an activity type', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Category')).not.toBeDisabled())
    await user.click(within(dialog).getByRole('button', { name: 'Create Activity Type' }))

    expect(await within(dialog).findByText('Enter a title.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false)
  })

  it('rejects an invalid color code without creating a record', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Category')).not.toBeDisabled())
    await user.type(within(dialog).getByLabelText('Title'), 'Launch')
    const hex = within(dialog).getByLabelText('Color hex code')
    await user.clear(hex)
    await user.type(hex, 'not-a-color')
    await user.click(within(dialog).getByRole('button', { name: 'Create Activity Type' }))

    expect(
      await within(dialog).findByText(/valid six-digit hexadecimal color code/i),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false)
  })

  it('creates an activity type and refreshes the list', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)
    const created: ActivityTypeRow = {
      id: 99,
      name: 'Q4 Product Launch Campaign',
      description: 'Launch notes',
      icon: 'e-learning',
      color: '#A01028',
      category_id: 1,
      category: { id: 1, name: 'Promotions' },
      status: true,
      created_date: '2026-09-22T00:00:00Z',
    }

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST' && /\/management\/activity-types\/?$/.test(url)) {
        return jsonResponse(created, 201)
      }
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      if (isActivityTypesList(url)) {
        return jsonResponse({
          ...listPage1,
          results: [created, ...page1Rows.slice(0, 5)],
          total: 35,
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Category')).not.toBeDisabled())
    await user.type(within(dialog).getByLabelText('Title'), 'Q4 Product Launch Campaign')
    await user.type(within(dialog).getByLabelText('Description'), 'Launch notes')
    await user.click(within(dialog).getByRole('button', { name: 'Create Activity Type' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Q4 Product Launch Campaign was added.',
    )
    expect(await screen.findByText('Q4 Product Launch Campaign')).toBeInTheDocument()
  })

  it('shows field errors from the create API without closing the panel', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST') {
        return jsonResponse({ errors: { name: ['This field may not be blank.'] } }, 400)
      }
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Category')).not.toBeDisabled())
    await user.type(within(dialog).getByLabelText('Title'), 'X')
    await user.click(within(dialog).getByRole('button', { name: 'Create Activity Type' }))

    expect(await within(dialog).findByText('This field may not be blank.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('opens the create panel from the /new route', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    renderPage(['/management/activity-types/new'])

    expect(await screen.findByRole('heading', { name: 'Create Activity Type' })).toBeInTheDocument()
    expect(screen.getByText('Blog post')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Activity' })).toBeInTheDocument()
  })

  it('asks to discard unsaved create changes and restores Add Activity focus', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Title'), 'Draft title')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Discard unsaved changes?')
    await user.click(within(confirm).getByRole('button', { name: 'Keep editing' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).getByLabelText('Title')).toHaveValue('Draft title')

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Discard' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false)
    expect(screen.getByRole('button', { name: 'Add Activity' })).toHaveFocus()
  })

  it('traps keyboard focus inside the create panel', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    const closeButton = within(dialog).getByRole('button', { name: 'Close' })
    closeButton.focus()
    await user.tab({ shift: true })
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('keeps entered values when create is forbidden', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST') {
        return jsonResponse(
          { detail: 'You do not have permission to manage activity types.', code: 'permission_denied' },
          403,
        )
      }
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Activity' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Category')).not.toBeDisabled())
    await user.type(within(dialog).getByLabelText('Title'), 'Secret campaign')
    await user.click(within(dialog).getByRole('button', { name: 'Create Activity Type' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'You do not have permission to manage activity types.',
    )
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Secret campaign')
  })

  it('edits an activity type and reflects the saved name', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'PATCH' && /\/activity-types\/1\/?$/.test(url)) {
        return jsonResponse({
          ...page1Rows[0],
          name: 'Blog post updated',
        })
      }
      if (isCategoriesList(url)) {
        return jsonResponse(categoriesList)
      }
      if (isActivityTypesList(url)) {
        return jsonResponse({
          ...listPage1,
          results: [{ ...page1Rows[0], name: 'Blog post updated' }, ...page1Rows.slice(1)],
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Edit Blog post' }))
    const dialog = await screen.findByRole('dialog')
    const nameInput = within(dialog).getByLabelText(/title/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Blog post updated')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Blog post updated')).toBeInTheDocument()
  })

  it('rolls back the status switch when the change fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
      () => jsonResponse({ detail: 'Activity type not found.', code: 'not_found' }, 404),
    ])

    renderPage()
    await screen.findByText('Blog post')

    const activeSwitch = screen.getByRole('switch', { name: /blog post active/i })
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
    await user.click(activeSwitch)

    expect(await screen.findByRole('alert')).toHaveTextContent('Activity type not found.')
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
  })

  it('saves a status switch and keeps it when list refresh fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/status') && init?.method === 'PATCH') {
        return jsonResponse({ id: 1, status: false })
      }
      if (isActivityTypesList(url)) {
        return jsonResponse(
          { detail: 'Activity type list retrieval failed.', code: 'server_error' },
          500,
        )
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('switch', { name: /blog post active/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Activity type turned off.')
    expect(screen.getByRole('switch', { name: /blog post inactive/i })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByText('Blog post')).toBeInTheDocument()
    expect(screen.getByText(/activity type list could not be refreshed/i)).toBeInTheDocument()
  })

  it('requires delete confirmation and removes only the selected activity type', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Email send')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      if (isActivityTypesList(url)) {
        return jsonResponse({
          ...listPage1,
          results: page1Rows.filter((row) => row.id !== 2),
          total: 33,
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Delete Email send' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Delete Email send?')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.queryByText('Email send')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Blog post')).toBeInTheDocument()
  })

  it('leaves the row in place when a referenced deletion is blocked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Blog post')

    vi.mocked(fetch).mockImplementation(async (_input, init) => {
      if (init?.method === 'DELETE') {
        return jsonResponse(
          { detail: 'This activity type is in use and cannot be deleted.', code: 'conflict' },
          409,
        )
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Delete Blog post' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This activity type is in use and cannot be deleted.',
    )
    expect(screen.getByText('Blog post')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
