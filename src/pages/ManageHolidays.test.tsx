import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logoutLocal } from '../api/client'
import type { HolidayRow, HolidaysListResponse } from '../api/types'
import { writeTokens } from '../auth/tokenStorage'
import { ManageHolidays } from './ManageHolidays'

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

const page1Rows: HolidayRow[] = [
  {
    id: 1,
    name: "New Year's Day",
    start_date: '2026-01-01',
    end_date: '2026-01-01',
    status: true,
  },
  {
    id: 2,
    name: 'Memorial Day',
    start_date: '2026-01-01',
    end_date: '2026-01-01',
    status: true,
  },
  {
    id: 3,
    name: '4th of July',
    start_date: '2026-01-01',
    end_date: '2026-01-01',
    status: true,
  },
  {
    id: 4,
    name: 'Labor Day',
    start_date: '2026-01-01',
    end_date: '2026-01-01',
    status: false,
  },
  {
    id: 5,
    name: 'Christmas Day',
    start_date: '2026-01-01',
    end_date: '2026-01-01',
    status: false,
  },
  {
    id: 6,
    name: 'Robert Taylor',
    start_date: '2026-01-01',
    end_date: '2026-01-01',
    status: true,
  },
]

const listPage1: HolidaysListResponse = {
  results: page1Rows,
  total: 18,
  page: 1,
  page_size: 6,
}

const listPage2: HolidaysListResponse = {
  results: [
    {
      id: 7,
      name: "Valentine's Day",
      start_date: '2026-02-14',
      end_date: '2026-02-14',
      status: true,
    },
  ],
  total: 18,
  page: 2,
  page_size: 6,
}

const emptyList: HolidaysListResponse = {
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
      <ManageHolidays />
    </MemoryRouter>,
  )
}

function isHolidaysList(url: string) {
  return (
    url.includes('/management/holidays') &&
    !url.includes('/import') &&
    !url.includes('/status')
  )
}

describe('ManageHolidays', () => {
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

  it('shows loading then holiday rows from the API', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()

    expect(screen.getByText(/loading holidays/i)).toBeInTheDocument()
    expect(await screen.findByText("New Year's Day")).toBeInTheDocument()
    expect(screen.getByText('Memorial Day')).toBeInTheDocument()
    expect(screen.getByText('4th of July')).toBeInTheDocument()
    expect(screen.getByText('Labor Day')).toBeInTheDocument()
    expect(screen.getByText('Christmas Day')).toBeInTheDocument()
    expect(screen.getByText('Robert Taylor')).toBeInTheDocument()
    expect(screen.getByText('Showing 1-6 of 18 users')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Holiday Name' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'START DATE' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'END DATE' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload List' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Holiday' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'oPEN CALANDER' })).toBeInTheDocument()
  })

  it('shows list error without an empty-list message', async () => {
    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse({ detail: 'Holiday list retrieval failed.', code: 'server_error' }, 500),
    ])

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Holiday list retrieval failed.')
    expect(screen.queryByText(/no holidays/i)).not.toBeInTheDocument()
    expect(screen.queryByText("New Year's Day")).not.toBeInTheDocument()
  })

  it('shows empty search results separately from errors', async () => {
    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(emptyList)])

    renderPage()

    expect(await screen.findByText(/no holidays have been added yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 0-0 of 0 users')).toBeInTheDocument()
  })

  it('searches holidays and resets to page one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('search=Labor')) {
        return jsonResponse({
          ...emptyList,
          results: [page1Rows[3]],
          total: 1,
        })
      }
      if (url.includes('/me/profile')) {
        return jsonResponse(profilePayload)
      }
      return jsonResponse(listPage1)
    })

    await user.type(screen.getByPlaceholderText(/search users/i), 'Labor')
    await vi.advanceTimersByTimeAsync(350)

    expect(await screen.findByText('Labor Day')).toBeInTheDocument()
    expect(screen.queryByText("New Year's Day")).not.toBeInTheDocument()
  })

  it('paginates with Prev disabled on the first page', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")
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
    expect(await screen.findByText("Valentine's Day")).toBeInTheDocument()
    expect(screen.getByText('Showing 7-12 of 18 users')).toBeInTheDocument()
    expect(screen.queryByText("New Year's Day")).not.toBeInTheDocument()
  })

  it('keeps the current page when a page request fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('page=2')) {
        return jsonResponse({ detail: 'Holiday list retrieval failed.', code: 'server_error' }, 500)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: '2' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Holiday list retrieval failed.')
    expect(screen.queryByText("Valentine's Day")).not.toBeInTheDocument()
    expect(screen.queryByText(/no holidays/i)).not.toBeInTheDocument()
  })

  it('blocks reversed dates in the add dialog without creating a holiday', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    await user.click(screen.getByRole('button', { name: 'Add Holiday' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/holiday name/i), 'Festival')
    await user.type(within(dialog).getByLabelText(/start date/i), '2026-01-10')
    await user.type(within(dialog).getByLabelText(/end date/i), '2026-01-01')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(
      await within(dialog).findByText(/end date cannot be earlier than the start date/i),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false)
  })

  it('creates a holiday and refreshes the list', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)
    const created: HolidayRow = {
      id: 20,
      name: 'Founders Day',
      start_date: '2026-03-01',
      end_date: '2026-03-01',
      status: true,
    }

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST' && /\/management\/holidays\/?$/.test(url)) {
        return jsonResponse(created, 201)
      }
      if (isHolidaysList(url)) {
        return jsonResponse({
          ...listPage1,
          results: [created, ...page1Rows.slice(0, 5)],
          total: 19,
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Add Holiday' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/holiday name/i), 'Founders Day')
    await user.type(within(dialog).getByLabelText(/start date/i), '2026-03-01')
    await user.type(within(dialog).getByLabelText(/end date/i), '2026-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Founders Day was added.')
    expect(await screen.findByText('Founders Day')).toBeInTheDocument()
  })

  it('shows field errors from the create API without closing the dialog', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (_input, init) => {
      if (init?.method === 'POST') {
        return jsonResponse({ errors: { name: ['This field may not be blank.'] } }, 400)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Add Holiday' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/holiday name/i), 'X')
    await user.type(within(dialog).getByLabelText(/start date/i), '2026-01-01')
    await user.type(within(dialog).getByLabelText(/end date/i), '2026-01-01')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByText('This field may not be blank.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('edits a holiday and reflects the saved name', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'PATCH' && /\/holidays\/1\/?$/.test(url)) {
        return jsonResponse({
          ...page1Rows[0],
          name: "New Year's Day Observed",
        })
      }
      if (isHolidaysList(url)) {
        return jsonResponse({
          ...listPage1,
          results: [{ ...page1Rows[0], name: "New Year's Day Observed" }, ...page1Rows.slice(1)],
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: "Edit New Year's Day" }))
    const dialog = screen.getByRole('dialog')
    const nameInput = within(dialog).getByLabelText(/holiday name/i)
    await user.clear(nameInput)
    await user.type(nameInput, "New Year's Day Observed")
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText("New Year's Day Observed")).toBeInTheDocument()
  })

  it('rolls back the status switch when the change fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([
      () => jsonResponse(profilePayload),
      () => jsonResponse(listPage1),
      () => jsonResponse({ detail: 'Holiday not found.', code: 'not_found' }, 404),
    ])

    renderPage()
    await screen.findByText("New Year's Day")

    const activeSwitch = screen.getByRole('switch', { name: /new year's day active/i })
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
    await user.click(activeSwitch)

    expect(await screen.findByRole('alert')).toHaveTextContent('Holiday not found.')
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true')
  })

  it('saves a status switch and keeps it when list refresh fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/status') && init?.method === 'PATCH') {
        return jsonResponse({ id: 1, status: false })
      }
      if (isHolidaysList(url)) {
        return jsonResponse({ detail: 'Holiday list retrieval failed.', code: 'server_error' }, 500)
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('switch', { name: /new year's day active/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Holiday turned off.')
    expect(screen.getByRole('switch', { name: /new year's day inactive/i })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByText("New Year's Day")).toBeInTheDocument()
    expect(screen.getByText(/holiday list could not be refreshed/i)).toBeInTheDocument()
  })

  it('requires delete confirmation and removes only the selected holiday', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Labor Day')

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      if (isHolidaysList(url)) {
        return jsonResponse({
          ...listPage1,
          results: page1Rows.filter((row) => row.id !== 4),
          total: 17,
        })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Delete Labor Day' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Delete Labor Day?')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.queryByText('Labor Day')).not.toBeInTheDocument()
    })
    expect(screen.getByText("New Year's Day")).toBeInTheDocument()
  })

  it('leaves the row in place when deletion fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText('Labor Day')

    vi.mocked(fetch).mockImplementation(async (_input, init) => {
      if (init?.method === 'DELETE') {
        return jsonResponse({ detail: 'Holiday not found.', code: 'not_found' }, 404)
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Delete Labor Day' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Holiday not found.')
    expect(screen.getByText('Labor Day')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('uploads a CSV and refreshes the list', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/holidays/import') && init?.method === 'POST') {
        return jsonResponse({ imported_count: 2 })
      }
      if (isHolidaysList(url)) {
        return jsonResponse({ ...listPage1, total: 20 })
      }
      return jsonResponse(profilePayload)
    })

    await user.click(screen.getByRole('button', { name: 'Upload List' }))
    const dialog = screen.getByRole('dialog')
    const file = new File(
      ['name,start_date,end_date,status\nFlag Day,2026-06-14,2026-06-14,true\n'],
      'holidays.csv',
      { type: 'text/csv' },
    )
    await user.upload(within(dialog).getByLabelText(/csv file/i), file)
    await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Imported 2 holidays.')
  })

  it('shows CSV row errors without claiming a successful import', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async (input, init) => {
      if (String(input).includes('/holidays/import') && init?.method === 'POST') {
        return jsonResponse(
          {
            row_errors: [
              { row: 2, field: 'start_date', message: 'Enter a valid date.' },
              { row: 3, field: 'name', message: 'Duplicate holiday name.' },
            ],
          },
          400,
        )
      }
      return jsonResponse(listPage1)
    })

    await user.click(screen.getByRole('button', { name: 'Upload List' }))
    const dialog = screen.getByRole('dialog')
    const file = new File(['bad,csv'], 'holidays.csv', { type: 'text/csv' })
    await user.upload(within(dialog).getByLabelText(/csv file/i), file)
    await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

    expect(await within(dialog).findByText(/could not be imported/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/row 2, start date/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/row 3, holiday name/i)).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('rejects an unsupported file without calling the import API', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    const fetchMock = vi.mocked(fetch)

    mockFetchSequence([() => jsonResponse(profilePayload), () => jsonResponse(listPage1)])

    renderPage()
    await screen.findByText("New Year's Day")

    fetchMock.mockImplementation(async () => jsonResponse(listPage1))

    await user.click(screen.getByRole('button', { name: 'Upload List' }))
    const dialog = screen.getByRole('dialog')
    const file = new File(['not csv'], 'holidays.txt', { type: 'text/plain' })
    fireEvent.change(within(dialog).getByLabelText(/csv file/i), { target: { files: [file] } })
    await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

    expect(await within(dialog).findByText(/unsupported file/i)).toBeInTheDocument()
    expect(fetchMock.mock.calls.some((call) => String(call[0]).includes('/holidays/import'))).toBe(
      false,
    )
  })
})
