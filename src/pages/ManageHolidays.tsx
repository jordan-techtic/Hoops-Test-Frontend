import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { ApiError } from '../api/client'
import {
  createHoliday,
  deleteHoliday,
  fetchHolidaysList,
  importHolidaysCsv,
  patchHoliday,
  patchHolidayStatus,
} from '../api/holidays'
import { fetchMyProfile } from '../api/profile'
import type { HolidayRow, HolidaysListQuery, HolidaysListResponse } from '../api/types'
import { MarketingCalendarHeader } from '../components/marketing/MarketingCalendarHeader'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  formatHolidayDate,
  holidayFormSchema,
  isSupportedHolidayCsv,
  type HolidayFormValues,
} from '../utils/holidayValidation'
import '../styles/my-profile.css'
import '../styles/manage-users.css'
import '../styles/manage-holidays.css'

const SEARCH_DEBOUNCE_MS = 300
const LIST_REFRESH_WARNING = 'Your change was saved, but the holiday list could not be refreshed.'

type ListState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: HolidaysListResponse }
  | { kind: 'empty'; data: HolidaysListResponse }
  | { kind: 'error'; message: string }

type DialogState =
  | { type: 'closed' }
  | { type: 'add' }
  | { type: 'edit'; holiday: HolidayRow }
  | { type: 'delete'; holiday: HolidayRow }
  | { type: 'upload' }

function formatResultsRange(total: number, page: number, pageSize: number): string {
  if (total === 0) {
    return 'Showing 0-0 of 0 users'
  }
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return `Showing ${start}-${end} of ${total} users`
}

function firstFieldMessage(error: ApiError, field: string): string | undefined {
  return error.fieldErrors?.[field]?.[0]
}

export function ManageHolidays() {
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [listState, setListState] = useState<ListState>({ kind: 'idle' })
  const [dialog, setDialog] = useState<DialogState>({ type: 'closed' })
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusMessageKind, setStatusMessageKind] = useState<'success' | 'error'>('success')
  const [listRefreshWarning, setListRefreshWarning] = useState<string | null>(null)
  const [statusSaving, setStatusSaving] = useState<Record<number, boolean>>({})

  const listGeneration = useRef(0)
  const mutationRefreshGeneration = useRef(0)
  const queryRef = useRef<HolidaysListQuery>({ search: '', page: 1 })
  const addTriggerRef = useRef<HTMLButtonElement>(null)
  const uploadTriggerRef = useRef<HTMLButtonElement>(null)
  const rowActionRef = useRef<HTMLButtonElement | null>(null)

  queryRef.current = {
    search: debouncedSearch,
    page,
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    const controller = new AbortController()
    void fetchMyProfile(controller.signal)
      .then((profile) => setProfileAvatarUrl(profile.avatar_url))
      .catch(() => setProfileAvatarUrl(null))
    return () => controller.abort()
  }, [])

  const applyListResponse = useCallback((data: HolidaysListResponse, generation: number) => {
    if (generation !== listGeneration.current) {
      return
    }
    if (data.results.length === 0) {
      setListState({ kind: 'empty', data })
    } else {
      setListState({ kind: 'ready', data })
    }
  }, [])

  const loadHolidays = useCallback(
    async (signal?: AbortSignal) => {
      const generation = ++listGeneration.current
      setListState({ kind: 'loading' })

      try {
        const data = await fetchHolidaysList(queryRef.current, signal)
        applyListResponse(data, generation)
      } catch (error: unknown) {
        if (signal?.aborted || generation !== listGeneration.current) {
          return
        }
        const message =
          error instanceof ApiError ? error.message : 'Holiday list retrieval failed.'
        setListState({ kind: 'error', message })
      }
    },
    [applyListResponse, debouncedSearch, page],
  )

  const syncListAfterMutation = useCallback(async () => {
    const generation = ++mutationRefreshGeneration.current
    let query = { ...queryRef.current }

    try {
      const data = await fetchHolidaysList(query)
      if (generation !== mutationRefreshGeneration.current) {
        return
      }
      const listGen = ++listGeneration.current
      applyListResponse(data, listGen)
      setListRefreshWarning(null)
    } catch (error: unknown) {
      if (generation !== mutationRefreshGeneration.current) {
        return
      }
      if (
        error instanceof ApiError &&
        error.status === 400 &&
        error.message.toLowerCase().includes('page')
      ) {
        const fallbackPage = Math.max(1, (query.page ?? 1) - 1)
        if (fallbackPage !== query.page) {
          setPage(fallbackPage)
          query = { ...query, page: fallbackPage }
          queryRef.current = query
          try {
            const data = await fetchHolidaysList(query)
            if (generation !== mutationRefreshGeneration.current) {
              return
            }
            const listGen = ++listGeneration.current
            applyListResponse(data, listGen)
            setListRefreshWarning(null)
            return
          } catch {
            setListRefreshWarning(LIST_REFRESH_WARNING)
            return
          }
        }
      }
      setListRefreshWarning(LIST_REFRESH_WARNING)
    }
  }, [applyListResponse])

  useEffect(() => {
    const controller = new AbortController()
    void loadHolidays(controller.signal)
    return () => controller.abort()
  }, [loadHolidays])

  const totalPages =
    listState.kind === 'ready' || listState.kind === 'empty'
      ? Math.max(1, Math.ceil(listState.data.total / listState.data.page_size))
      : 1

  const currentList =
    listState.kind === 'ready' || listState.kind === 'empty' ? listState.data : null

  const closeDialog = () => {
    const wasAdd = dialog.type === 'add'
    const wasUpload = dialog.type === 'upload'
    setDialog({ type: 'closed' })
    if (wasAdd) {
      addTriggerRef.current?.focus()
    } else if (wasUpload) {
      uploadTriggerRef.current?.focus()
    } else {
      rowActionRef.current?.focus()
    }
  }

  const handleStatusToggle = async (holiday: HolidayRow) => {
    const nextStatus = !holiday.status
    setStatusMessage(null)
    setListRefreshWarning(null)
    setStatusSaving((prev) => ({ ...prev, [holiday.id]: true }))

    try {
      const patchResponse = await patchHolidayStatus(holiday.id, { status: nextStatus })
      setStatusSaving((prev) => ({ ...prev, [holiday.id]: false }))
      setStatusMessageKind('success')
      setStatusMessage(nextStatus ? 'Holiday turned on.' : 'Holiday turned off.')

      setListState((prev) => {
        if (prev.kind !== 'ready' && prev.kind !== 'empty') {
          return prev
        }
        const updatedResults = prev.data.results.map((row) =>
          row.id === holiday.id ? { ...row, status: patchResponse.status } : row,
        )
        return {
          kind: updatedResults.length === 0 ? 'empty' : 'ready',
          data: { ...prev.data, results: updatedResults },
        }
      })

      await syncListAfterMutation()
    } catch (error: unknown) {
      setStatusSaving((prev) => ({ ...prev, [holiday.id]: false }))
      const message =
        error instanceof ApiError ? error.message : 'Unable to update holiday status.'
      setStatusMessageKind('error')
      setStatusMessage(humanizeApiErrorMessage(message))
    }
  }

  const emptyMessage =
    debouncedSearch.trim().length > 0
      ? 'No holidays match your search.'
      : 'No holidays have been added yet.'

  return (
    <div className="manage-users-page manage-holidays-page">
      <a className="skip-link my-profile-page__skip" href="#manage-holidays-main">
        Skip to content
      </a>
      <MarketingCalendarHeader avatarUrl={profileAvatarUrl} />

      <div className="manage-users-page__title-row">
        <div>
          <h1 className="manage-users-page__title">Holiday Management</h1>
          <p className="manage-users-page__subtitle">
            Manage company-wide holidays and observances.
          </p>
        </div>
        <div className="manage-users-page__controls">
          <label className="mu-search" htmlFor="manage-holidays-search">
            <span className="visually-hidden">Search holidays</span>
            <img
              src="/assets/manage-holidays/icon-search.svg"
              alt=""
              width={14}
              height={14}
              aria-hidden
            />
            <input
              id="manage-holidays-search"
              type="search"
              placeholder="Search users..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              autoComplete="off"
            />
          </label>
          <button
            ref={uploadTriggerRef}
            type="button"
            className="mh-upload-btn"
            onClick={() => setDialog({ type: 'upload' })}
          >
            <img
              src="/assets/manage-holidays/icon-upload.svg"
              alt=""
              width={16}
              height={16}
              aria-hidden
            />
            Upload List
          </button>
          <button
            ref={addTriggerRef}
            type="button"
            className="mu-btn-invite"
            onClick={() => setDialog({ type: 'add' })}
          >
            <img
              src="/assets/manage-holidays/icon-plus.svg"
              alt=""
              width={14}
              height={14}
              aria-hidden
            />
            Add Holiday
          </button>
        </div>
      </div>

      {listRefreshWarning ? (
        <p className="manage-users-page__banner manage-users-page__banner--warning" role="alert">
          {listRefreshWarning}
        </p>
      ) : null}
      {statusMessage ? (
        <p
          className={`manage-users-page__banner manage-users-page__banner--${
            statusMessageKind === 'success' ? 'success' : 'error'
          }`}
          role={statusMessageKind === 'success' ? 'status' : 'alert'}
        >
          {statusMessage}
        </p>
      ) : null}

      <main id="manage-holidays-main" className="manage-users-page__workspace">
        {listState.kind === 'loading' || listState.kind === 'idle' ? (
          <p className="manage-users-page__status" aria-live="polite">
            Loading holidays…
          </p>
        ) : null}

        {listState.kind === 'error' ? (
          <div className="manage-users-page__banner manage-users-page__banner--error" role="alert">
            <p>{listState.message}</p>
          </div>
        ) : null}

        {listState.kind === 'ready' || listState.kind === 'empty' ? (
          <>
            <section className="mu-panel" aria-label="Holidays">
              <table className="mu-table mh-table">
                <thead>
                  <tr>
                    <th scope="col">Holiday Name</th>
                    <th scope="col">START DATE</th>
                    <th scope="col">END DATE</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listState.kind === 'empty' ? (
                    <tr>
                      <td colSpan={5} className="manage-users-page__empty">
                        {emptyMessage}
                      </td>
                    </tr>
                  ) : (
                    listState.data.results.map((holiday) => (
                      <tr key={holiday.id}>
                        <td>
                          <div className="mh-holiday-cell">
                            <span className="mh-holiday-icon" aria-hidden>
                              <img
                                src="/assets/manage-holidays/icon-calendar.svg"
                                alt=""
                                width={16}
                                height={16}
                              />
                            </span>
                            <p className="mh-holiday-name">{holiday.name}</p>
                          </div>
                        </td>
                        <td>{formatHolidayDate(holiday.start_date)}</td>
                        <td>{formatHolidayDate(holiday.end_date)}</td>
                        <td>
                          <HolidayStatusSwitch
                            holiday={holiday}
                            disabled={Boolean(statusSaving[holiday.id])}
                            onToggle={() => void handleStatusToggle(holiday)}
                          />
                        </td>
                        <td>
                          <div className="mh-actions">
                            <button
                              type="button"
                              className="mh-action-btn"
                              aria-label={`Edit ${holiday.name}`}
                              onClick={(event) => {
                                rowActionRef.current = event.currentTarget
                                setDialog({ type: 'edit', holiday })
                              }}
                            >
                              <img
                                src="/assets/manage-holidays/icon-pencil.svg"
                                alt=""
                                width={16}
                                height={16}
                                aria-hidden
                              />
                            </button>
                            <button
                              type="button"
                              className="mh-action-btn"
                              aria-label={`Delete ${holiday.name}`}
                              onClick={(event) => {
                                rowActionRef.current = event.currentTarget
                                setDialog({ type: 'delete', holiday })
                              }}
                            >
                              <img
                                src="/assets/manage-holidays/icon-trash.svg"
                                alt=""
                                width={16}
                                height={16}
                                aria-hidden
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            {currentList ? (
              <nav className="mu-pagination" aria-label="Holiday list pagination">
                <p className="mu-pagination__summary">
                  {formatResultsRange(currentList.total, currentList.page, currentList.page_size)}
                </p>
                <div className="mu-pagination__pages">
                  <button
                    type="button"
                    className="mu-page-btn mu-page-btn--nav"
                    disabled={currentList.page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Prev
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => {
                    const pageNumber = index + 1
                    return (
                      <button
                        key={pageNumber}
                        type="button"
                        className={`mu-page-btn ${
                          pageNumber === currentList.page ? 'mu-page-btn--active' : ''
                        }`}
                        aria-current={pageNumber === currentList.page ? 'page' : undefined}
                        onClick={() => setPage(pageNumber)}
                      >
                        {pageNumber}
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    className="mu-page-btn mu-page-btn--nav"
                    disabled={currentList.page >= totalPages}
                    onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  >
                    Next
                  </button>
                </div>
              </nav>
            ) : null}
          </>
        ) : null}
      </main>

      {dialog.type === 'add' || dialog.type === 'edit' ? (
        <HolidayFormDialog
          mode={dialog.type}
          holiday={dialog.type === 'edit' ? dialog.holiday : undefined}
          onClose={closeDialog}
          onSaved={async (message) => {
            setStatusMessageKind('success')
            setStatusMessage(message)
            setListRefreshWarning(null)
            closeDialog()
            await syncListAfterMutation()
          }}
        />
      ) : null}

      {dialog.type === 'delete' ? (
        <DeleteHolidayDialog
          holiday={dialog.holiday}
          onClose={closeDialog}
          onDeleted={async () => {
            const removed = dialog.holiday
            setStatusMessageKind('success')
            setStatusMessage(`${removed.name} was deleted.`)
            setListRefreshWarning(null)
            setListState((prev) => {
              if (prev.kind !== 'ready' && prev.kind !== 'empty') {
                return prev
              }
              const updatedResults = prev.data.results.filter((row) => row.id !== removed.id)
              const nextTotal = Math.max(0, prev.data.total - 1)
              return {
                kind: updatedResults.length === 0 ? 'empty' : 'ready',
                data: { ...prev.data, results: updatedResults, total: nextTotal },
              }
            })
            closeDialog()
            const onLastItemOfLaterPage =
              currentList &&
              currentList.page > 1 &&
              currentList.results.length === 1 &&
              currentList.results[0]?.id === removed.id
            if (onLastItemOfLaterPage) {
              const newPage = currentList.page - 1
              setPage(newPage)
              queryRef.current = { ...queryRef.current, page: newPage }
            }
            await syncListAfterMutation()
          }}
        />
      ) : null}

      {dialog.type === 'upload' ? (
        <UploadHolidaysDialog
          onClose={closeDialog}
          onImported={async (count) => {
            setStatusMessageKind('success')
            setStatusMessage(
              count === 1 ? 'Imported 1 holiday.' : `Imported ${count} holidays.`,
            )
            setListRefreshWarning(null)
            closeDialog()
            await syncListAfterMutation()
          }}
        />
      ) : null}
    </div>
  )
}

function HolidayStatusSwitch({
  holiday,
  disabled,
  onToggle,
}: {
  holiday: HolidayRow
  disabled: boolean
  onToggle: () => void
}) {
  const isOn = holiday.status
  return (
    <button
      type="button"
      role="switch"
      className={`mu-switch ${isOn ? 'mu-switch--on' : 'mu-switch--off'}`}
      aria-checked={isOn}
      aria-label={`${holiday.name} ${isOn ? 'active' : 'inactive'}`}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className="mu-switch__thumb" />
    </button>
  )
}

function useModalFocus(dialogRef: { current: HTMLElement | null }, onClose: () => void) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    const focusable = dialog?.querySelector<HTMLElement>(
      'input, button, select, textarea, [href], [tabindex]:not([tabindex="-1"])',
    )
    focusable?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialog) {
        return
      }
      const elements = [
        ...dialog.querySelectorAll<HTMLElement>(
          'input, button, select, textarea, [href], [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((element) => !element.hasAttribute('disabled'))
      if (elements.length === 0) {
        return
      }
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [dialogRef])
}

function ModalShell({
  titleId,
  title,
  onClose,
  children,
}: {
  titleId: string
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useModalFocus(dialogRef, onClose)

  return (
    <div className="mh-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="mh-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>
  )
}

function HolidayFormDialog({
  mode,
  holiday,
  onClose,
  onSaved,
}: {
  mode: 'add' | 'edit'
  holiday?: HolidayRow
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}) {
  const titleId = useId()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const isEdit = mode === 'edit'

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors },
  } = useAppForm(holidayFormSchema, {
    defaultValues: {
      name: holiday?.name ?? '',
      start_date: holiday?.start_date ?? '',
      end_date: holiday?.end_date ?? '',
      status: holiday?.status ?? true,
    },
    mode: 'onSubmit',
  })

  const statusValue = watch('status')

  const applyServerFieldErrors = (error: ApiError) => {
    const fields = ['name', 'start_date', 'end_date', 'status'] as const
    let assigned = false
    for (const field of fields) {
      const message = firstFieldMessage(error, field)
      if (message) {
        setError(field, { type: 'server', message })
        assigned = true
      }
    }
    if (!assigned) {
      setSubmitError(humanizeApiErrorMessage(error.message))
    }
  }

  const onSubmit = async (values: HolidayFormValues) => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      if (isEdit && holiday) {
        await patchHoliday(holiday.id, {
          name: values.name,
          start_date: values.start_date,
          end_date: values.end_date,
          status: values.status,
        })
        await onSaved(`${values.name} was updated.`)
      } else {
        await createHoliday({
          name: values.name,
          start_date: values.start_date,
          end_date: values.end_date,
        })
        await onSaved(`${values.name} was added.`)
      }
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        applyServerFieldErrors(error)
      } else {
        setSubmitError(isEdit ? 'Unable to save holiday.' : 'Unable to create holiday.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell
      titleId={titleId}
      title={isEdit ? 'Edit Holiday' : 'Add Holiday'}
      onClose={onClose}
    >
      <p className="mh-dialog__intro">
        {isEdit
          ? 'Update the holiday name, dates, and status.'
          : 'Create a company-wide holiday. New holidays start active.'}
      </p>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="mh-dialog__fields">
          <div className="mh-dialog__field">
            <label htmlFor="holiday-name">Holiday name</label>
            <input
              id="holiday-name"
              type="text"
              autoComplete="off"
              aria-invalid={errors.name ? true : undefined}
              {...register('name')}
            />
            <FieldError message={errors.name?.message} />
          </div>
          <div className="mh-dialog__row">
            <div className="mh-dialog__field">
              <label htmlFor="holiday-start-date">Start date</label>
              <input
                id="holiday-start-date"
                type="date"
                aria-invalid={errors.start_date ? true : undefined}
                {...register('start_date')}
              />
              <FieldError message={errors.start_date?.message} />
            </div>
            <div className="mh-dialog__field">
              <label htmlFor="holiday-end-date">End date</label>
              <input
                id="holiday-end-date"
                type="date"
                aria-invalid={errors.end_date ? true : undefined}
                {...register('end_date')}
              />
              <FieldError message={errors.end_date?.message} />
            </div>
          </div>
          <div className="mh-dialog__field">
            <span id="holiday-status-label">Active status</span>
            <div className="mh-dialog__status">
              <button
                type="button"
                role="switch"
                className={`mu-switch ${statusValue ? 'mu-switch--on' : 'mu-switch--off'}`}
                aria-checked={statusValue}
                aria-labelledby="holiday-status-label"
                disabled={!isEdit}
                onClick={() => setValue('status', !statusValue, { shouldDirty: true })}
              >
                <span className="mu-switch__thumb" />
              </button>
              <span className="mh-dialog__status-label">{statusValue ? 'Active' : 'Inactive'}</span>
            </div>
            <FieldError message={errors.status?.message} />
          </div>
        </div>
        {submitError ? (
          <p className="mh-dialog__alert" role="alert">
            {submitError}
          </p>
        ) : null}
        <div className="mh-dialog__actions">
          <button type="button" className="mh-dialog__btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="mh-dialog__btn mh-dialog__btn--primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

function DeleteHolidayDialog({
  holiday,
  onClose,
  onDeleted,
}: {
  holiday: HolidayRow
  onClose: () => void
  onDeleted: () => Promise<void>
}) {
  const titleId = useId()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const onConfirm = async () => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      await deleteHoliday(holiday.id)
      await onDeleted()
    } catch (error: unknown) {
      const message =
        error instanceof ApiError ? error.message : 'Unable to delete holiday.'
      setSubmitError(humanizeApiErrorMessage(message))
      setSubmitting(false)
    }
  }

  return (
    <ModalShell titleId={titleId} title="Delete holiday" onClose={onClose}>
      <p className="mh-dialog__intro">
        Delete {holiday.name}? This removes it from the holiday list.
      </p>
      {submitError ? (
        <p className="mh-dialog__alert" role="alert">
          {submitError}
        </p>
      ) : null}
      <div className="mh-dialog__actions">
        <button type="button" className="mh-dialog__btn" onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button
          type="button"
          className="mh-dialog__btn mh-dialog__btn--danger"
          disabled={submitting}
          onClick={() => void onConfirm()}
        >
          {submitting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </ModalShell>
  )
}

function UploadHolidaysDialog({
  onClose,
  onImported,
}: {
  onClose: () => void
  onImported: (count: number) => Promise<void>
}) {
  const titleId = useId()
  const fileInputId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitError(null)
    setRowErrors([])

    if (!file) {
      setSubmitError('Choose a CSV file to upload.')
      return
    }
    if (!isSupportedHolidayCsv(file)) {
      setSubmitError('Unsupported file. Upload a CSV file with name, start_date, end_date, and status columns.')
      return
    }

    setSubmitting(true)
    try {
      const response = await importHolidaysCsv(file)
      await onImported(response.imported_count)
    } catch (error: unknown) {
      if (error instanceof ApiError && error.rowErrors && error.rowErrors.length > 0) {
        setRowErrors(
          error.rowErrors.map(
            (rowError) =>
              `Row ${rowError.row}, ${humanizeApiErrorMessage(`${rowError.field}: ${rowError.message}`)}`,
          ),
        )
        setSubmitError('The CSV could not be imported because some rows are invalid.')
      } else if (error instanceof ApiError) {
        const fileMessage = firstFieldMessage(error, 'file')
        setSubmitError(fileMessage ?? humanizeApiErrorMessage(error.message))
      } else {
        setSubmitError('Holiday import failed.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell titleId={titleId} title="Upload List" onClose={onClose}>
      <p className="mh-dialog__intro">
        Upload a CSV file with columns <strong>name</strong>, <strong>start_date</strong>,{' '}
        <strong>end_date</strong>, and <strong>status</strong>. Dates must use ISO format{' '}
        <strong>YYYY-MM-DD</strong>. Status is <strong>true</strong> or <strong>false</strong>.
      </p>
      <pre className="mh-dialog__code">{`name,start_date,end_date,status
New Year's Day,2026-01-01,2026-01-01,true`}</pre>
      <form noValidate onSubmit={(event) => void onSubmit(event)}>
        <div className="mh-dialog__fields mh-dialog__fields--upload">
          <div className="mh-dialog__field">
            <label htmlFor={fileInputId}>CSV file</label>
            <input
              id={fileInputId}
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null)
                setSubmitError(null)
                setRowErrors([])
              }}
            />
          </div>
        </div>
        {submitError ? (
          <p className="mh-dialog__alert" role="alert">
            {submitError}
          </p>
        ) : null}
        {rowErrors.length > 0 ? (
          <ul className="mh-row-errors" role="alert">
            {rowErrors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        ) : null}
        <div className="mh-dialog__actions">
          <button type="button" className="mh-dialog__btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="mh-dialog__btn mh-dialog__btn--primary" disabled={submitting}>
            {submitting ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
