import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import {
  deleteActivityType,
  fetchActivityTypesList,
  patchActivityType,
  patchActivityTypeStatus,
} from '../api/activityTypes'
import { fetchAllActiveCategories } from '../api/categories'
import { fetchMyProfile } from '../api/profile'
import type {
  ActivityTypeRow,
  ActivityTypesListQuery,
  ActivityTypesListResponse,
  CategoryRow,
} from '../api/types'
import { MarketingCalendarHeader } from '../components/marketing/MarketingCalendarHeader'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { CreateActivityTypePanel } from '../screens/CreateActivityTypePanel'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  ACTIVITY_TYPE_ICONS,
  activityTypeFormSchema,
  formatActivityCreatedDate,
  type ActivityTypeFormValues,
} from '../utils/activityTypeValidation'
import { normalizeHexColor } from '../utils/color'
import '../styles/my-profile.css'
import '../styles/manage-users.css'
import '../styles/manage-activity-types.css'

export const ACTIVITY_TYPES_PATH = '/management/activity-types'
export const ACTIVITY_TYPES_NEW_PATH = '/management/activity-types/new'

const SEARCH_DEBOUNCE_MS = 300
const LIST_REFRESH_WARNING =
  'Your change was saved, but the activity type list could not be refreshed.'

type ListState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: ActivityTypesListResponse }
  | { kind: 'empty'; data: ActivityTypesListResponse }
  | { kind: 'error'; message: string }

type DialogState =
  | { type: 'closed' }
  | { type: 'edit'; activity: ActivityTypeRow }
  | { type: 'delete'; activity: ActivityTypeRow }

function formatResultsRange(total: number, page: number, pageSize: number): string {
  if (total === 0) {
    return 'Showing 0-0 of 0 entries'
  }
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return `Showing ${start}-${end} of ${total} entries`
}

function firstFieldMessage(error: ApiError, field: string): string | undefined {
  return error.fieldErrors?.[field]?.[0]
}

function activityCategoryChoice(
  activity: ActivityTypeRow,
): { id: number; name: string } | undefined {
  if (activity.category) {
    return { id: activity.category.id, name: activity.category.name }
  }
  if (activity.category_id) {
    return { id: activity.category_id, name: '' }
  }
  return undefined
}

function mergeCategoryChoices(
  active: CategoryRow[],
  current?: { id: number; name: string },
): CategoryRow[] {
  if (!current || active.some((row) => row.id === current.id)) {
    return active
  }
  return [
    {
      id: current.id,
      name: current.name,
      description: '',
      status: false,
      created_date: '',
    },
    ...active,
  ]
}

export function ManageActivityTypes() {
  const navigate = useNavigate()
  const location = useLocation()
  const isCreateOpen = location.pathname === ACTIVITY_TYPES_NEW_PATH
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
  const queryRef = useRef<ActivityTypesListQuery>({ search: '', page: 1 })
  const addTriggerRef = useRef<HTMLButtonElement>(null)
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

  const applyListResponse = useCallback((data: ActivityTypesListResponse, generation: number) => {
    if (generation !== listGeneration.current) {
      return
    }
    if (data.results.length === 0) {
      setListState({ kind: 'empty', data })
    } else {
      setListState({ kind: 'ready', data })
    }
  }, [])

  const loadActivityTypes = useCallback(
    async (signal?: AbortSignal) => {
      const generation = ++listGeneration.current
      setListState({ kind: 'loading' })

      try {
        const data = await fetchActivityTypesList(queryRef.current, signal)
        applyListResponse(data, generation)
      } catch (error: unknown) {
        if (signal?.aborted || generation !== listGeneration.current) {
          return
        }
        const message =
          error instanceof ApiError ? error.message : 'Activity type list retrieval failed.'
        setListState({ kind: 'error', message })
      }
    },
    [applyListResponse, debouncedSearch, page],
  )

  const syncListAfterMutation = useCallback(async () => {
    const generation = ++mutationRefreshGeneration.current
    let query = { ...queryRef.current }

    try {
      const data = await fetchActivityTypesList(query)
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
            const data = await fetchActivityTypesList(query)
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
    void loadActivityTypes(controller.signal)
    return () => controller.abort()
  }, [loadActivityTypes])

  const totalPages =
    listState.kind === 'ready' || listState.kind === 'empty'
      ? Math.max(1, Math.ceil(listState.data.total / listState.data.page_size))
      : 1

  const currentList =
    listState.kind === 'ready' || listState.kind === 'empty' ? listState.data : null

  const closeDialog = () => {
    setDialog({ type: 'closed' })
    rowActionRef.current?.focus()
  }

  const closeCreatePanel = () => {
    navigate(ACTIVITY_TYPES_PATH)
    queueMicrotask(() => addTriggerRef.current?.focus())
  }

  const handleStatusToggle = async (activity: ActivityTypeRow) => {
    const nextStatus = !activity.status
    setStatusMessage(null)
    setListRefreshWarning(null)
    setStatusSaving((prev) => ({ ...prev, [activity.id]: true }))

    try {
      const patchResponse = await patchActivityTypeStatus(activity.id, { status: nextStatus })
      setStatusSaving((prev) => ({ ...prev, [activity.id]: false }))
      setStatusMessageKind('success')
      setStatusMessage(nextStatus ? 'Activity type turned on.' : 'Activity type turned off.')

      setListState((prev) => {
        if (prev.kind !== 'ready' && prev.kind !== 'empty') {
          return prev
        }
        const updatedResults = prev.data.results.map((row) =>
          row.id === activity.id ? { ...row, status: patchResponse.status } : row,
        )
        return {
          kind: updatedResults.length === 0 ? 'empty' : 'ready',
          data: { ...prev.data, results: updatedResults },
        }
      })

      await syncListAfterMutation()
    } catch (error: unknown) {
      setStatusSaving((prev) => ({ ...prev, [activity.id]: false }))
      const message =
        error instanceof ApiError ? error.message : 'Unable to update activity type status.'
      setStatusMessageKind('error')
      setStatusMessage(humanizeApiErrorMessage(message))
    }
  }

  const emptyMessage =
    debouncedSearch.trim().length > 0
      ? 'No activity types match your search.'
      : 'No activity types have been added yet.'

  return (
    <div className="manage-users-page manage-activity-types-page">
      <a className="skip-link my-profile-page__skip" href="#manage-activity-types-main">
        Skip to content
      </a>
      <MarketingCalendarHeader avatarUrl={profileAvatarUrl} />

      <div className="manage-users-page__title-row">
        <div>
          <h1 className="manage-users-page__title">Manage Activity</h1>
          <p className="manage-users-page__subtitle">
            Review system access, modifications, and exports.
          </p>
        </div>
        <div className="manage-users-page__controls">
          <label className="mu-search" htmlFor="manage-activity-types-search">
            <span className="visually-hidden">Filter activities</span>
            <img
              src="/assets/manage-activity-types/icon-search.svg"
              alt=""
              width={14}
              height={14}
              aria-hidden
            />
            <input
              id="manage-activity-types-search"
              type="search"
              placeholder="Filter activities..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              autoComplete="off"
            />
          </label>
          <button
            ref={addTriggerRef}
            type="button"
            className="mu-btn-invite"
            onClick={() => {
              setDialog({ type: 'closed' })
              navigate(ACTIVITY_TYPES_NEW_PATH)
            }}
          >
            <img
              src="/assets/manage-activity-types/icon-plus.svg"
              alt=""
              width={14}
              height={14}
              aria-hidden
            />
            Add Activity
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

      <main id="manage-activity-types-main" className="manage-users-page__workspace">
        {listState.kind === 'loading' || listState.kind === 'idle' ? (
          <p className="manage-users-page__status" aria-live="polite">
            Loading activity types…
          </p>
        ) : null}

        {listState.kind === 'error' ? (
          <div className="manage-users-page__banner manage-users-page__banner--error" role="alert">
            <p>{listState.message}</p>
            <button type="button" className="mat-retry" onClick={() => void loadActivityTypes()}>
              Retry
            </button>
          </div>
        ) : null}

        {listState.kind === 'ready' || listState.kind === 'empty' ? (
          <>
            <section className="mu-panel" aria-label="Activity types">
              <table className="mu-table mat-table">
                <thead>
                  <tr>
                    <th scope="col">Activity Name</th>
                    <th scope="col">Description</th>
                    <th scope="col">Category</th>
                    <th scope="col">Color</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created Date</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listState.kind === 'empty' ? (
                    <tr>
                      <td colSpan={7} className="manage-users-page__empty">
                        {emptyMessage}
                      </td>
                    </tr>
                  ) : (
                    listState.data.results.map((activity) => (
                      <tr key={activity.id}>
                        <td>
                          <p className="mat-name">{activity.name}</p>
                        </td>
                        <td>{activity.description ?? ''}</td>
                        <td>{activity.category?.name ?? ''}</td>
                        <td>
                          {activity.color ? (
                            <div className="mat-color">
                              <span
                                className="mat-color__dot"
                                style={{ background: activity.color }}
                                aria-hidden
                              />
                              <span className="mat-color__code">{activity.color}</span>
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <ActivityStatusSwitch
                            activity={activity}
                            disabled={Boolean(statusSaving[activity.id])}
                            onToggle={() => void handleStatusToggle(activity)}
                          />
                        </td>
                        <td>
                          {activity.created_date
                            ? formatActivityCreatedDate(activity.created_date)
                            : ''}
                        </td>
                        <td>
                          <div className="mat-actions">
                            <button
                              type="button"
                              className="mat-action-btn"
                              aria-label={`Edit ${activity.name}`}
                              onClick={(event) => {
                                rowActionRef.current = event.currentTarget
                                setDialog({ type: 'edit', activity })
                              }}
                            >
                              <img
                                src="/assets/manage-activity-types/icon-pencil.svg"
                                alt=""
                                width={16}
                                height={16}
                                aria-hidden
                              />
                            </button>
                            <button
                              type="button"
                              className="mat-action-btn"
                              aria-label={`Delete ${activity.name}`}
                              onClick={(event) => {
                                rowActionRef.current = event.currentTarget
                                setDialog({ type: 'delete', activity })
                              }}
                            >
                              <img
                                src="/assets/manage-activity-types/icon-trash.svg"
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
              <nav className="mu-pagination" aria-label="Activity type list pagination">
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

      {isCreateOpen ? (
        <CreateActivityTypePanel
          onClose={closeCreatePanel}
          onSaved={async (message) => {
            setStatusMessageKind('success')
            setStatusMessage(message)
            setListRefreshWarning(null)
            closeCreatePanel()
            await syncListAfterMutation()
          }}
        />
      ) : null}

      {dialog.type === 'edit' ? (
        <EditActivityTypeDialog
          activity={dialog.activity}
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
        <DeleteActivityTypeDialog
          activity={dialog.activity}
          onClose={closeDialog}
          onDeleted={async () => {
            const removed = dialog.activity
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
    </div>
  )
}

function ActivityStatusSwitch({
  activity,
  disabled,
  onToggle,
}: {
  activity: ActivityTypeRow
  disabled: boolean
  onToggle: () => void
}) {
  const isOn = activity.status
  return (
    <button
      type="button"
      role="switch"
      className={`mu-switch ${isOn ? 'mu-switch--on' : 'mu-switch--off'}`}
      aria-checked={isOn}
      aria-label={`${activity.name} ${isOn ? 'active' : 'inactive'}`}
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
  className,
  children,
}: {
  titleId: string
  title: string
  onClose: () => void
  className?: string
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useModalFocus(dialogRef, onClose)

  return (
    <div className="mat-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className={className ?? 'mat-dialog mat-dialog--simple'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {title ? <h2 id={titleId}>{title}</h2> : null}
        {children}
      </div>
    </div>
  )
}

function applyServerFieldErrors(
  error: ApiError,
  setError: (field: keyof ActivityTypeFormValues, options: { type: string; message: string }) => void,
  setSubmitError: (message: string) => void,
) {
  const fields = ['name', 'description', 'icon', 'category_id', 'color', 'status'] as const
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

function EditActivityTypeDialog({
  activity,
  onClose,
  onSaved,
}: {
  activity: ActivityTypeRow
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}) {
  const titleId = useId()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [categoriesError, setCategoriesError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors },
  } = useAppForm(activityTypeFormSchema, {
    defaultValues: {
      name: activity.name ?? '',
      description: activity.description ?? '',
      icon: activity.icon ?? ACTIVITY_TYPE_ICONS[0].id,
      category_id: activity.category_id ?? activity.category?.id ?? 0,
      color: activity.color ?? '#A01028',
      status: activity.status,
    },
    mode: 'onSubmit',
  })

  const statusValue = watch('status')
  const iconValue = watch('icon')
  const colorValue = watch('color')
  const categoryValue = watch('category_id')

  useEffect(() => {
    const controller = new AbortController()
    void fetchAllActiveCategories(controller.signal)
      .then((rows) => {
        setCategories(mergeCategoryChoices(rows, activityCategoryChoice(activity)))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setCategories(mergeCategoryChoices([], activityCategoryChoice(activity)))
        setCategoriesError(
          error instanceof ApiError ? error.message : 'Unable to load categories.',
        )
      })
    return () => controller.abort()
  }, [activity])

  const onSubmit = async (values: ActivityTypeFormValues) => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      await patchActivityType(activity.id, {
        name: values.name,
        description: values.description,
        icon: values.icon,
        color: normalizeHexColor(values.color),
        category_id: values.category_id,
        status: values.status,
      })
      await onSaved(`${values.name} was updated.`)
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        applyServerFieldErrors(error, setError, setSubmitError)
      } else {
        setSubmitError('Unable to save activity type.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell titleId={titleId} title="Edit activity type" onClose={onClose}>
      <p className="mat-dialog__intro">
        Update the activity name, icon, category, color, and status.
      </p>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="mat-dialog__fields">
          <div className="mat-dialog__field">
            <label htmlFor="edit-activity-name">Title</label>
            <input
              id="edit-activity-name"
              type="text"
              autoComplete="off"
              aria-invalid={errors.name ? true : undefined}
              {...register('name')}
            />
            <FieldError message={errors.name?.message} />
          </div>
          <div className="mat-dialog__row">
            <div className="mat-dialog__field">
              <label htmlFor="edit-activity-icon">Icon</label>
              <select
                id="edit-activity-icon"
                value={iconValue}
                onChange={(event) =>
                  setValue('icon', event.target.value, { shouldValidate: true, shouldDirty: true })
                }
              >
                {ACTIVITY_TYPE_ICONS.map((icon) => (
                  <option key={icon.id} value={icon.id}>
                    {icon.label}
                  </option>
                ))}
              </select>
              <FieldError message={errors.icon?.message} />
            </div>
            <div className="mat-dialog__field">
              <label htmlFor="edit-activity-category">Category</label>
              <select
                id="edit-activity-category"
                value={categoryValue}
                onChange={(event) =>
                  setValue('category_id', Number(event.target.value), {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {category.status ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
              <FieldError message={errors.category_id?.message ?? categoriesError ?? undefined} />
            </div>
          </div>
          <div className="mat-dialog__field">
            <label htmlFor="edit-activity-description">Description</label>
            <textarea
              id="edit-activity-description"
              aria-invalid={errors.description ? true : undefined}
              {...register('description')}
            />
            <FieldError message={errors.description?.message} />
          </div>
          <div className="mat-dialog__field">
            <label htmlFor="edit-activity-color">Color</label>
            <div className="mat-edit-color">
              <span className="mat-preview-swatch" style={{ background: colorValue }} aria-hidden />
              <input
                id="edit-activity-color"
                type="text"
                aria-invalid={errors.color ? true : undefined}
                value={colorValue}
                onChange={(event) =>
                  setValue('color', event.target.value, { shouldValidate: true, shouldDirty: true })
                }
              />
            </div>
            <FieldError message={errors.color?.message} />
          </div>
          <div className="mat-dialog__field">
            <span id="edit-activity-status-label">Active status</span>
            <div className="mat-dialog__status">
              <button
                type="button"
                role="switch"
                className={`mu-switch ${statusValue ? 'mu-switch--on' : 'mu-switch--off'}`}
                aria-checked={statusValue}
                aria-labelledby="edit-activity-status-label"
                onClick={() => setValue('status', !statusValue, { shouldDirty: true })}
              >
                <span className="mu-switch__thumb" />
              </button>
              <span className="mat-dialog__status-label">{statusValue ? 'Active' : 'Inactive'}</span>
            </div>
            <FieldError message={errors.status?.message} />
          </div>
        </div>
        {submitError ? (
          <p className="mat-dialog__alert" role="alert">
            {submitError}
          </p>
        ) : null}
        <div className="mat-dialog__actions">
          <button type="button" className="mat-dialog__btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="mat-dialog__btn mat-dialog__btn--primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

function DeleteActivityTypeDialog({
  activity,
  onClose,
  onDeleted,
}: {
  activity: ActivityTypeRow
  onClose: () => void
  onDeleted: () => Promise<void>
}) {
  const titleId = useId()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const onConfirm = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitError(null)
    setSubmitting(true)
    try {
      await deleteActivityType(activity.id)
      await onDeleted()
    } catch (error: unknown) {
      setSubmitError(
        error instanceof ApiError ? error.message : 'Unable to delete activity type.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell titleId={titleId} title="Delete activity type" onClose={onClose}>
      <p className="mat-dialog__intro">
        Delete {activity.name}? This removes it from the activity type list.
      </p>
      <form onSubmit={onConfirm}>
        {submitError ? (
          <p className="mat-dialog__alert" role="alert">
            {submitError}
          </p>
        ) : null}
        <div className="mat-dialog__actions">
          <button type="button" className="mat-dialog__btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="mat-dialog__btn mat-dialog__btn--danger"
            disabled={submitting}
          >
            {submitting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
