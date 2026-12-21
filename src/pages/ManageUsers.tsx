import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import {
  fetchManageUsersList,
  patchManageUserStatus,
  submitUserInvitation,
} from '../api/manageUsers'
import { fetchMyProfile } from '../api/profile'
import { PREVIEW_MANAGE_USER_AVATARS } from '../api/previewData'
import type {
  ManageUserRow,
  ManageUsersListQuery,
  ManageUsersListResponse,
  ManageUserStatus,
} from '../api/types'
import { MarketingCalendarHeader } from '../components/marketing/MarketingCalendarHeader'
import { UserAvatar } from '../components/marketing/UserAvatar'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { isDesignPreview } from '../config/env'
import { invitationEmailSchema, type InvitationEmailValues } from '../utils/invitationValidation'
import { formatUserLastActive } from '../utils/relativeTime'
import '../styles/my-profile.css'
import '../styles/manage-users.css'

const SEARCH_DEBOUNCE_MS = 300

type ListState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: ManageUsersListResponse }
  | { kind: 'empty'; data: ManageUsersListResponse }
  | { kind: 'error'; message: string }

function manageUsersQueriesEqual(a: ManageUsersListQuery, b: ManageUsersListQuery): boolean {
  return (
    (a.search ?? '').trim() === (b.search ?? '').trim() &&
    (a.role ?? '') === (b.role ?? '') &&
    (a.status ?? '') === (b.status ?? '') &&
    (a.page ?? 1) === (b.page ?? 1)
  )
}

function displayFullName(user: ManageUserRow): string {
  return `${user.first_name} ${user.last_name}`.trim()
}

function userInitials(user: ManageUserRow): string {
  const first = user.first_name.trim().charAt(0)
  const last = user.last_name.trim().charAt(0)
  const value = `${first}${last}`.toUpperCase()
  return value || '?'
}

function roleBadgeVariant(role: string, index: number): string {
  if (role === 'Super Admin') {
    return 'mu-role-badge--super'
  }
  const variants = [
    'mu-role-badge--admin-violet',
    'mu-role-badge--admin-gray',
    'mu-role-badge--admin-indigo',
  ]
  return variants[index % variants.length] ?? 'mu-role-badge--default'
}

function formatResultsRange(total: number, page: number, pageSize: number): string {
  if (total === 0) {
    return 'Showing 0-0 of 0 users'
  }
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return `Showing ${start}-${end} of ${total} users`
}

function statusLabel(value: ManageUserStatus | ''): string {
  if (value === 'active') {
    return 'Active'
  }
  if (value === 'inactive') {
    return 'Inactive'
  }
  return 'All'
}

export function ManageUsers() {
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<ManageUserStatus | ''>('')
  const [page, setPage] = useState(1)
  const [listState, setListState] = useState<ListState>({ kind: 'idle' })
  const [roleOptions, setRoleOptions] = useState<string[]>([])
  const [statusOptions] = useState<ManageUserStatus[]>(['active', 'inactive'])
  const [inviteOpen, setInviteOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusMessageKind, setStatusMessageKind] = useState<'success' | 'error'>('success')
  const [listRefreshError, setListRefreshError] = useState<string | null>(null)
  const [statusSaving, setStatusSaving] = useState<Record<number, boolean>>({})

  const listGeneration = useRef(0)
  const queryRef = useRef<ManageUsersListQuery>({
    search: '',
    role: undefined,
    status: undefined,
    page: 1,
  })
  const inviteTriggerRef = useRef<HTMLButtonElement>(null)

  queryRef.current = {
    search: debouncedSearch,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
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

  const applyListResponse = useCallback((data: ManageUsersListResponse, generation: number) => {
    if (generation !== listGeneration.current) {
      return
    }
    setRoleOptions(data.filter_options.roles)
    if (data.results.length === 0) {
      setListState({ kind: 'empty', data })
    } else {
      setListState({ kind: 'ready', data })
    }
  }, [])

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      const generation = ++listGeneration.current
      const querySnapshot = { ...queryRef.current }
      setListState({ kind: 'loading' })

      try {
        const data = await fetchManageUsersList(querySnapshot, signal)
        if (
          generation !== listGeneration.current ||
          !manageUsersQueriesEqual(querySnapshot, queryRef.current)
        ) {
          return
        }
        applyListResponse(data, generation)
      } catch (error: unknown) {
        if (signal?.aborted || generation !== listGeneration.current) {
          return
        }
        if (!manageUsersQueriesEqual(querySnapshot, queryRef.current)) {
          return
        }
        const message =
          error instanceof ApiError ? error.message : 'User list retrieval failed.'
        setListState({ kind: 'error', message })
      }
    },
    [applyListResponse, debouncedSearch, roleFilter, statusFilter, page],
  )

  const syncListAfterMutation = useCallback(async () => {
    const generation = ++listGeneration.current
    const querySnapshot = { ...queryRef.current }
    let query = { ...querySnapshot }

    const applyIfCurrent = (data: ManageUsersListResponse) => {
      if (
        generation !== listGeneration.current ||
        !manageUsersQueriesEqual(querySnapshot, queryRef.current)
      ) {
        return false
      }
      applyListResponse(data, generation)
      return true
    }

    const fetchForQuery = async (activeQuery: ManageUsersListQuery) => {
      return fetchManageUsersList(activeQuery)
    }

    try {
      const data = await fetchForQuery(query)
      if (applyIfCurrent(data)) {
        return
      }
      return
    } catch (error: unknown) {
      if (
        generation !== listGeneration.current ||
        !manageUsersQueriesEqual(querySnapshot, queryRef.current)
      ) {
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
            const data = await fetchForQuery(query)
            if (applyIfCurrent(data)) {
              return
            }
            return
          } catch (retryError: unknown) {
            if (
              generation !== listGeneration.current ||
              !manageUsersQueriesEqual(querySnapshot, queryRef.current)
            ) {
              return
            }
            throw retryError
          }
        }
      }
      throw error
    }
  }, [applyListResponse])

  useEffect(() => {
    const controller = new AbortController()
    void loadUsers(controller.signal)
    return () => controller.abort()
  }, [loadUsers])

  const onRoleFilterChange = (value: string) => {
    setRoleFilter(value)
    setPage(1)
  }

  const onStatusFilterChange = (value: ManageUserStatus | '') => {
    setStatusFilter(value)
    setPage(1)
  }

  const totalPages =
    listState.kind === 'ready' || listState.kind === 'empty'
      ? Math.max(1, Math.ceil(listState.data.total / listState.data.page_size))
      : 1

  const currentList =
    listState.kind === 'ready' || listState.kind === 'empty' ? listState.data : null

  const handleStatusToggle = async (user: ManageUserRow) => {
    const nextStatus: ManageUserStatus = user.status === 'active' ? 'inactive' : 'active'
    setStatusMessage(null)
    setListRefreshError(null)
    setStatusSaving((prev) => ({ ...prev, [user.id]: true }))

    const pageBeforeToggle =
      listState.kind === 'ready' || listState.kind === 'empty' ? listState.data.page : page
    const resultsCountBefore =
      listState.kind === 'ready' || listState.kind === 'empty'
        ? listState.data.results.length
        : 0

    try {
      const patchResponse = await patchManageUserStatus(user.id, { status: nextStatus })
      setStatusSaving((prev) => ({ ...prev, [user.id]: false }))
      setStatusMessageKind('success')
      setStatusMessage(
        nextStatus === 'active' ? 'Account access turned on.' : 'Account access turned off.',
      )

      setListState((prev) => {
        if (prev.kind !== 'ready' && prev.kind !== 'empty') {
          return prev
        }
        const savedStatus = patchResponse.status
        let updatedResults = prev.data.results.map((row) =>
          row.id === user.id ? { ...row, status: savedStatus } : row,
        )
        let total = prev.data.total
        if (statusFilter && savedStatus !== statusFilter) {
          const removed = updatedResults.some((row) => row.id === user.id)
          updatedResults = updatedResults.filter((row) => row.id !== user.id)
          if (removed) {
            total = Math.max(0, total - 1)
          }
        }
        const nextKind = updatedResults.length === 0 ? 'empty' : 'ready'
        return { kind: nextKind, data: { ...prev.data, results: updatedResults, total } }
      })

      if (
        statusFilter === 'active' &&
        nextStatus === 'inactive' &&
        resultsCountBefore === 1 &&
        pageBeforeToggle > 1
      ) {
        const newPage = pageBeforeToggle - 1
        setPage(newPage)
        queryRef.current = { ...queryRef.current, page: newPage }
      }

      try {
        await syncListAfterMutation()
      } catch {
        setListRefreshError(
          'Could not refresh the user list. Your change was saved—try changing filters or reloading the page.',
        )
      }
    } catch (error: unknown) {
      setStatusSaving((prev) => ({ ...prev, [user.id]: false }))
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to update account status.'
      setStatusMessageKind('error')
      setStatusMessage(message)
    }
  }

  const openInvite = () => {
    setInviteOpen(true)
  }

  const closeInvite = () => {
    setInviteOpen(false)
    inviteTriggerRef.current?.focus()
  }

  return (
    <div className="manage-users-page">
      <a className="skip-link my-profile-page__skip" href="#manage-users-main">
        Skip to content
      </a>
      <MarketingCalendarHeader avatarUrl={profileAvatarUrl} />

      <div className="manage-users-page__title-row">
        <div>
          <h1 className="manage-users-page__title">Manage Users</h1>
          <p className="manage-users-page__subtitle">
            Invite people and turn their accounts on or off.
          </p>
        </div>
        <div className="manage-users-page__controls">
          <FilterMenu
            label={`Role: ${roleFilter || 'All'}`}
            ariaLabel="Filter by role"
            options={[{ value: '', label: 'All' }, ...roleOptions.map((r) => ({ value: r, label: r }))]}
            value={roleFilter}
            onChange={onRoleFilterChange}
          />
          <FilterMenu
            label={`Status: ${statusFilter ? statusLabel(statusFilter) : 'All'}`}
            ariaLabel="Filter by status"
            options={[
              { value: '', label: 'All' },
              ...statusOptions.map((s) => ({
                value: s,
                label: statusLabel(s),
              })),
            ]}
            value={statusFilter}
            onChange={(value) => onStatusFilterChange(value as ManageUserStatus | '')}
          />
          <div className="manage-users-page__search-group">
            <label className="mu-search" htmlFor="manage-users-search">
              <span className="visually-hidden">Search users</span>
              <img
                src="/assets/manage-users/icon-search.svg"
                alt=""
                width={14}
                height={14}
                aria-hidden
              />
              <input
                id="manage-users-search"
                type="search"
                placeholder="Search users..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                autoComplete="off"
              />
            </label>
            <button
              ref={inviteTriggerRef}
              type="button"
              className="mu-btn-invite"
              onClick={openInvite}
            >
              <img
                src="/assets/manage-users/icon-plus.svg"
                alt=""
                width={14}
                height={14}
                aria-hidden
              />
              Invite User
            </button>
          </div>
        </div>
      </div>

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
      {listRefreshError ? (
        <p className="manage-users-page__banner manage-users-page__banner--error" role="alert">
          {listRefreshError}
        </p>
      ) : null}

      <main id="manage-users-main" className="manage-users-page__workspace">
        {listState.kind === 'loading' || listState.kind === 'idle' ? (
          <p className="manage-users-page__status" aria-live="polite">
            Loading users…
          </p>
        ) : null}

        {listState.kind === 'error' ? (
          <div className="manage-users-page__banner manage-users-page__banner--error" role="alert">
            <p>{listState.message}</p>
          </div>
        ) : null}

        {listState.kind === 'ready' || listState.kind === 'empty' ? (
          <>
            <section className="mu-panel" aria-label="Users">
              <table className="mu-table">
                <thead>
                  <tr>
                    <th scope="col">User Name</th>
                    <th scope="col">Email Address</th>
                    <th scope="col">Role</th>
                    <th scope="col">Last Active</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {listState.kind === 'empty' ? (
                    <tr>
                      <td colSpan={5} className="manage-users-page__empty">
                        No users match your search and filters.
                      </td>
                    </tr>
                  ) : (
                    listState.data.results.map((user, index) => (
                      <tr key={user.id}>
                        <td>
                          <div className="mu-user-cell">
                            <ManageUserAvatar user={user} />
                            <p className="mu-user-cell__name">{displayFullName(user)}</p>
                          </div>
                        </td>
                        <td>{user.email}</td>
                        <td>
                          <span
                            className={`mu-role-badge ${roleBadgeVariant(user.role, index)}`}
                          >
                            {user.role || '—'}
                          </span>
                        </td>
                        <td>{formatUserLastActive(user.last_active_at)}</td>
                        <td>
                          <StatusSwitch
                            user={user}
                            disabled={Boolean(statusSaving[user.id])}
                            onToggle={() => void handleStatusToggle(user)}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            {currentList ? (
              <nav className="mu-pagination" aria-label="User list pagination">
                <p className="mu-pagination__summary">
                  {formatResultsRange(currentList.total, currentList.page, currentList.page_size)}
                </p>
                <div className="mu-pagination__pages">
                  <button
                    type="button"
                    className="mu-page-btn"
                    disabled={currentList.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                    className="mu-page-btn"
                    disabled={currentList.page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </nav>
            ) : null}
          </>
        ) : null}
      </main>

      {inviteOpen ? (
        <InviteUserDialog
          onClose={closeInvite}
          onSuccess={(email) => {
            setStatusMessageKind('success')
            setStatusMessage(`Invitation sent to ${email}.`)
            closeInvite()
          }}
        />
      ) : null}
    </div>
  )
}

function ManageUserAvatar({ user }: { user: ManageUserRow }) {
  const previewSrc =
    isDesignPreview() && PREVIEW_MANAGE_USER_AVATARS[user.id]
      ? PREVIEW_MANAGE_USER_AVATARS[user.id]
      : undefined

  if (previewSrc) {
    return <UserAvatar src={previewSrc} size={32} alt="" />
  }

  return (
    <span
      className="mc-avatar mc-avatar--fallback"
      style={{ width: 32, height: 32 }}
      aria-hidden
    >
      <span className="mc-avatar__initials">{userInitials(user)}</span>
    </span>
  )
}

type FilterOption = { value: string; label: string }

type FilterMenuProps = {
  label: string
  ariaLabel: string
  options: FilterOption[]
  value: string
  onChange: (value: string) => void
}

function FilterMenu({ label, ariaLabel, options, value, onChange }: FilterMenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  return (
    <div className="mu-filter">
      <button
        ref={triggerRef}
        type="button"
        className="mu-filter__trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
      >
        {label}
        <img
          src="/assets/manage-users/icon-chevron-down.svg"
          alt=""
          width={12}
          height={12}
          aria-hidden
        />
      </button>
      {open ? (
        <ul
          ref={menuRef}
          id={menuId}
          className="mu-filter__menu"
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map((option) => (
            <li key={option.value || 'all'} role="presentation">
              <button
                type="button"
                role="option"
                className="mu-filter__option"
                aria-selected={value === option.value}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

type StatusSwitchProps = {
  user: ManageUserRow
  disabled: boolean
  onToggle: () => void
}

function StatusSwitch({ user, disabled, onToggle }: StatusSwitchProps) {
  const isOn = user.status === 'active'
  return (
    <button
      type="button"
      role="switch"
      className={`mu-switch ${isOn ? 'mu-switch--on' : 'mu-switch--off'}`}
      aria-checked={isOn}
      aria-label={`${displayFullName(user)} account ${isOn ? 'active' : 'inactive'}`}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className="mu-switch__thumb" />
    </button>
  )
}

type InviteUserDialogProps = {
  onClose: () => void
  onSuccess: (email: string) => void
}

function InviteUserDialog({ onClose, onSuccess }: InviteUserDialogProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useAppForm(invitationEmailSchema, {
    defaultValues: { email: '' },
    mode: 'onSubmit',
  })

  useEffect(() => {
    const dialog = dialogRef.current
    const focusable = dialog?.querySelector<HTMLElement>(
      'input, button, [href], [tabindex]:not([tabindex="-1"])',
    )
    focusable?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) {
        return
      }
      const elements = dialog.querySelectorAll<HTMLElement>(
        'input, button, [href], [tabindex]:not([tabindex="-1"])',
      )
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
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const onSubmit = async (values: InvitationEmailValues) => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      const response = await submitUserInvitation(values.email)
      onSuccess(response.email)
    } catch (error: unknown) {
      const message =
        error instanceof ApiError ? error.message : 'Invitation submission failed.'
      setSubmitError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mu-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="mu-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>Invite User</h2>
        <p>Send an invitation email to add a new team member.</p>
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="mu-dialog__field">
            <label htmlFor="invite-email">Email address</label>
            <input
              id="invite-email"
              type="email"
              autoComplete="email"
              aria-invalid={errors.email ? true : undefined}
              {...register('email')}
            />
            <FieldError message={errors.email?.message} />
          </div>
          {submitError ? (
            <p className="mu-dialog__alert" role="alert">
              {submitError}
            </p>
          ) : null}
          <div className="mu-dialog__actions">
            <button
              ref={closeButtonRef}
              type="button"
              className="mu-dialog__btn"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="mu-dialog__btn mu-dialog__btn--primary" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send invitation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}