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
  createCategory,
  deleteCategory,
  fetchCategoriesList,
  patchCategory,
  patchCategoryStatus,
} from '../api/categories'
import { fetchMyProfile } from '../api/profile'
import type { CategoriesListQuery, CategoriesListResponse, CategoryRow } from '../api/types'
import { MarketingCalendarHeader } from '../components/marketing/MarketingCalendarHeader'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  categoryFormSchema,
  formatCategoryCreatedDate,
  type CategoryFormValues,
} from '../utils/categoryValidation'
import '../styles/my-profile.css'
import '../styles/manage-users.css'
import '../styles/manage-categories.css'

const SEARCH_DEBOUNCE_MS = 300
const LIST_REFRESH_WARNING = 'Your change was saved, but the category list could not be refreshed.'

type ListState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: CategoriesListResponse }
  | { kind: 'empty'; data: CategoriesListResponse }
  | { kind: 'error'; message: string }

type DialogState =
  | { type: 'closed' }
  | { type: 'add' }
  | { type: 'edit'; category: CategoryRow }
  | { type: 'delete'; category: CategoryRow }

function formatResultsRange(total: number, page: number, pageSize: number): string {
  if (total === 0) {
    return 'Showing 0-0 of 0 categories'
  }
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return `Showing ${start}-${end} of ${total} categories`
}

function firstFieldMessage(error: ApiError, field: string): string | undefined {
  return error.fieldErrors?.[field]?.[0]
}

export function ManageCategories() {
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
  const queryRef = useRef<CategoriesListQuery>({ search: '', page: 1 })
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

  const applyListResponse = useCallback((data: CategoriesListResponse, generation: number) => {
    if (generation !== listGeneration.current) {
      return
    }
    if (data.results.length === 0) {
      setListState({ kind: 'empty', data })
    } else {
      setListState({ kind: 'ready', data })
    }
  }, [])

  const loadCategories = useCallback(
    async (signal?: AbortSignal) => {
      const generation = ++listGeneration.current
      setListState({ kind: 'loading' })

      try {
        const data = await fetchCategoriesList(queryRef.current, signal)
        applyListResponse(data, generation)
      } catch (error: unknown) {
        if (signal?.aborted || generation !== listGeneration.current) {
          return
        }
        const message =
          error instanceof ApiError ? error.message : 'Category list retrieval failed.'
        setListState({ kind: 'error', message })
      }
    },
    [applyListResponse, debouncedSearch, page],
  )

  const syncListAfterMutation = useCallback(async () => {
    const generation = ++mutationRefreshGeneration.current
    let query = { ...queryRef.current }

    try {
      const data = await fetchCategoriesList(query)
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
            const data = await fetchCategoriesList(query)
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
    void loadCategories(controller.signal)
    return () => controller.abort()
  }, [loadCategories])

  const totalPages =
    listState.kind === 'ready' || listState.kind === 'empty'
      ? Math.max(1, Math.ceil(listState.data.total / listState.data.page_size))
      : 1

  const currentList =
    listState.kind === 'ready' || listState.kind === 'empty' ? listState.data : null

  const closeDialog = () => {
    const wasAdd = dialog.type === 'add'
    setDialog({ type: 'closed' })
    if (wasAdd) {
      addTriggerRef.current?.focus()
    } else {
      rowActionRef.current?.focus()
    }
  }

  const handleStatusToggle = async (category: CategoryRow) => {
    const nextStatus = !category.status
    setStatusMessage(null)
    setListRefreshWarning(null)
    setStatusSaving((prev) => ({ ...prev, [category.id]: true }))

    try {
      const patchResponse = await patchCategoryStatus(category.id, { status: nextStatus })
      setStatusSaving((prev) => ({ ...prev, [category.id]: false }))
      setStatusMessageKind('success')
      setStatusMessage(nextStatus ? 'Category turned on.' : 'Category turned off.')

      setListState((prev) => {
        if (prev.kind !== 'ready' && prev.kind !== 'empty') {
          return prev
        }
        const updatedResults = prev.data.results.map((row) =>
          row.id === category.id ? { ...row, status: patchResponse.status } : row,
        )
        return {
          kind: updatedResults.length === 0 ? 'empty' : 'ready',
          data: { ...prev.data, results: updatedResults },
        }
      })

      await syncListAfterMutation()
    } catch (error: unknown) {
      setStatusSaving((prev) => ({ ...prev, [category.id]: false }))
      const message =
        error instanceof ApiError ? error.message : 'Unable to update category status.'
      setStatusMessageKind('error')
      setStatusMessage(humanizeApiErrorMessage(message))
    }
  }

  const emptyMessage =
    debouncedSearch.trim().length > 0
      ? 'No categories match your search.'
      : 'No categories have been added yet.'

  return (
    <div className="manage-users-page manage-categories-page">
      <a className="skip-link my-profile-page__skip" href="#manage-categories-main">
        Skip to content
      </a>
      <MarketingCalendarHeader avatarUrl={profileAvatarUrl} />

      <div className="manage-users-page__title-row">
        <div>
          <h1 className="manage-users-page__title">Manage Category</h1>
          <p className="manage-users-page__subtitle">
            Create and manage the categories used when creating marketing calendar activities.
          </p>
        </div>
        <div className="manage-users-page__controls">
          <label className="mu-search" htmlFor="manage-categories-search">
            <span className="visually-hidden">Filter categories</span>
            <img
              src="/assets/manage-activity-types/icon-search.svg"
              alt=""
              width={14}
              height={14}
              aria-hidden
            />
            <input
              id="manage-categories-search"
              type="search"
              placeholder="Filter categories..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              autoComplete="off"
            />
          </label>
          <button
            ref={addTriggerRef}
            type="button"
            className="mu-btn-invite"
            onClick={() => setDialog({ type: 'add' })}
          >
            <img
              src="/assets/manage-activity-types/icon-plus.svg"
              alt=""
              width={14}
              height={14}
              aria-hidden
            />
            Add Category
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

      <main id="manage-categories-main" className="manage-users-page__workspace">
        {listState.kind === 'loading' || listState.kind === 'idle' ? (
          <p className="manage-users-page__status" aria-live="polite">
            Loading categories…
          </p>
        ) : null}

        {listState.kind === 'error' ? (
          <div className="manage-users-page__banner manage-users-page__banner--error" role="alert">
            <p>{listState.message}</p>
          </div>
        ) : null}

        {listState.kind === 'ready' || listState.kind === 'empty' ? (
          <>
            <section className="mu-panel" aria-label="Categories">
              <table className="mu-table mcat-table">
                <thead>
                  <tr>
                    <th scope="col">Category Name</th>
                    <th scope="col">Description</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created Date</th>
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
                    listState.data.results.map((category) => (
                      <tr key={category.id}>
                        <td>
                          <p className="mcat-name">{category.name}</p>
                        </td>
                        <td>{category.description}</td>
                        <td>
                          <CategoryStatusSwitch
                            category={category}
                            disabled={Boolean(statusSaving[category.id])}
                            onToggle={() => void handleStatusToggle(category)}
                          />
                        </td>
                        <td>{formatCategoryCreatedDate(category.created_date)}</td>
                        <td>
                          <div className="mcat-actions">
                            <button
                              type="button"
                              className="mcat-action-btn"
                              aria-label={`Edit ${category.name}`}
                              onClick={(event) => {
                                rowActionRef.current = event.currentTarget
                                setDialog({ type: 'edit', category })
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
                              className="mcat-action-btn"
                              aria-label={`Delete ${category.name}`}
                              onClick={(event) => {
                                rowActionRef.current = event.currentTarget
                                setDialog({ type: 'delete', category })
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
              <nav className="mu-pagination" aria-label="Category list pagination">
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
        <CategoryFormDialog
          mode={dialog.type}
          category={dialog.type === 'edit' ? dialog.category : undefined}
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
        <DeleteCategoryDialog
          category={dialog.category}
          onClose={closeDialog}
          onDeleted={async () => {
            const removed = dialog.category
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

function CategoryStatusSwitch({
  category,
  disabled,
  onToggle,
}: {
  category: CategoryRow
  disabled: boolean
  onToggle: () => void
}) {
  const isOn = category.status
  return (
    <button
      type="button"
      role="switch"
      className={`mu-switch ${isOn ? 'mu-switch--on' : 'mu-switch--off'}`}
      aria-checked={isOn}
      aria-label={`${category.name} ${isOn ? 'active' : 'inactive'}`}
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
    <div className="mcat-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="mcat-dialog"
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

function CategoryFormDialog({
  mode,
  category,
  onClose,
  onSaved,
}: {
  mode: 'add' | 'edit'
  category?: CategoryRow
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
  } = useAppForm(categoryFormSchema, {
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      status: category?.status ?? true,
    },
    mode: 'onSubmit',
  })

  const statusValue = watch('status')

  const applyServerFieldErrors = (error: ApiError) => {
    const fields = ['name', 'description', 'status'] as const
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

  const onSubmit = async (values: CategoryFormValues) => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      if (isEdit && category) {
        await patchCategory(category.id, {
          name: values.name,
          description: values.description,
          status: values.status,
        })
        await onSaved(`${values.name} was updated.`)
      } else {
        await createCategory({
          name: values.name,
          description: values.description,
        })
        await onSaved(`${values.name} was added.`)
      }
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        applyServerFieldErrors(error)
      } else {
        setSubmitError(isEdit ? 'Unable to save category.' : 'Unable to create category.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell
      titleId={titleId}
      title={isEdit ? 'Edit category' : 'Add Category'}
      onClose={onClose}
    >
      <p className="mcat-dialog__intro">
        {isEdit
          ? 'Update the category name, description, and status.'
          : 'Create a category. New categories start active.'}
      </p>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="mcat-dialog__fields">
          <div className="mcat-dialog__field">
            <label htmlFor="category-name">Category name</label>
            <input
              id="category-name"
              type="text"
              autoComplete="off"
              aria-invalid={errors.name ? true : undefined}
              {...register('name')}
            />
            <FieldError message={errors.name?.message} />
          </div>
          <div className="mcat-dialog__field">
            <label htmlFor="category-description">Description</label>
            <textarea
              id="category-description"
              aria-invalid={errors.description ? true : undefined}
              {...register('description')}
            />
            <FieldError message={errors.description?.message} />
          </div>
          {isEdit ? (
            <div className="mcat-dialog__field">
              <span id="category-status-label">Active status</span>
              <div className="mcat-dialog__status">
                <button
                  type="button"
                  role="switch"
                  className={`mu-switch ${statusValue ? 'mu-switch--on' : 'mu-switch--off'}`}
                  aria-checked={statusValue}
                  aria-labelledby="category-status-label"
                  onClick={() => setValue('status', !statusValue, { shouldDirty: true })}
                >
                  <span className="mu-switch__thumb" />
                </button>
                <span className="mcat-dialog__status-label">
                  {statusValue ? 'Active' : 'Inactive'}
                </span>
              </div>
              <FieldError message={errors.status?.message} />
            </div>
          ) : null}
        </div>
        {submitError ? (
          <p className="mcat-dialog__alert" role="alert">
            {submitError}
          </p>
        ) : null}
        <div className="mcat-dialog__actions">
          <button type="button" className="mcat-dialog__btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="mcat-dialog__btn mcat-dialog__btn--primary"
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

function DeleteCategoryDialog({
  category,
  onClose,
  onDeleted,
}: {
  category: CategoryRow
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
      await deleteCategory(category.id)
      await onDeleted()
    } catch (error: unknown) {
      setSubmitError(error instanceof ApiError ? error.message : 'Unable to delete category.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell titleId={titleId} title="Delete category" onClose={onClose}>
      <p className="mcat-dialog__intro">
        Delete {category.name}? This removes it from the category list.
      </p>
      <form onSubmit={onConfirm}>
        {submitError ? (
          <p className="mcat-dialog__alert" role="alert">
            {submitError}
          </p>
        ) : null}
        <div className="mcat-dialog__actions">
          <button type="button" className="mcat-dialog__btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="mcat-dialog__btn mcat-dialog__btn--danger"
            disabled={submitting}
          >
            {submitting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
