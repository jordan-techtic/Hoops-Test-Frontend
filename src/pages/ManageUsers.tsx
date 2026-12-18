import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../api/client'
import {
  listManageUsers,
  manageUserDisplayName,
  manageUserInitials,
  patchManageUserStatus,
  submitUserInvitation,
} from '../api/manageUsers'
import { fetchAuthenticatedImage, getMyProfile } from '../api/profile'
import type {
  ManageUserRow,
  ManageUserStatus,
  ManageUsersFilterOptions,
  ManageUsersListResponse,
  UserProfile,
} from '../api/types'
import { useAuthStore } from '../auth/authStore'
import { ProfileWorkspaceHeader } from '../components/profile/ProfileWorkspaceHeader'
import { Button } from '../components/ui/Button'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { formatRelativeTime } from '../utils/relativeTime'
import '../styles/manage-users.css'

type ListLoadState = 'idle' | 'loading' | 'error' | 'ready'
type AccessState = 'unknown' | 'allowed' | 'denied'

const inviteEmailSchema = z.object({
  email: z.string().min(1, 'Email address is required.').email('Enter a valid email address.'),
})

type InviteEmailValues = z.infer<typeof inviteEmailSchema>

const SEARCH_DEBOUNCE_MS = 300

function displayRole(role: string): string {
  return role.trim() === '' ? 'Not available' : role
}

function resultRange(list: ManageUsersListResponse | null): { start: number; end: number; total: number } {
  if (!list) {
    return { start: 0, end: 0, total: 0 }
  }
  const { total, page, page_size: pageSize } = list
  if (total === 0) {
    return { start: 0, end: 0, total: 0 }
  }
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return { start, end, total }
}

function initialsFromProfile(profile: UserProfile | null, username: string | undefined): string {
  if (profile) {
    const fromName = `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`.trim()
    if (fromName) {
      return fromName.toUpperCase()
    }
  }
  if (username) {
    return username.slice(0, 2).toUpperCase()
  }
  return '?'
}

export function ManageUsersPage() {
  const authUserId = useAuthStore((state) => state.user?.user_id)
  const username = useAuthStore((state) => state.user?.username)

  const [avatarObjectUrl, setAvatarObjectUrl] = useState<string | null>(null)
  const [accessState, setAccessState] = useState<AccessState>('unknown')
  const [listLoadState, setListLoadState] = useState<ListLoadState>('idle')
  const [listError, setListError] = useState<string | null>(null)
  const [listData, setListData] = useState<ManageUsersListResponse | null>(null)
  const [filterOptions, setFilterOptions] = useState<ManageUsersFilterOptions>({
    roles: [],
    statuses: ['active', 'inactive'],
  })
  const [headerProfile, setHeaderProfile] = useState<UserProfile | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | ManageUserStatus>('')
  const [page, setPage] = useState(1)

  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteFeedback, setInviteFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const [statusSavingIds, setStatusSavingIds] = useState<Set<number>>(() => new Set())
  const [rowStatusErrors, setRowStatusErrors] = useState<Record<number, string>>({})

  const listRequestId = useRef(0)
  const listAbortRef = useRef<AbortController | null>(null)

  const {
    register: registerInvite,
    handleSubmit: handleInviteSubmit,
    reset: resetInviteForm,
    formState: { errors: inviteErrors, isSubmitting: inviteSubmitting },
  } = useAppForm(inviteEmailSchema, {
    defaultValues: { email: '' },
    mode: 'onSubmit',
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, roleFilter, statusFilter])

  const loadUsers = useCallback(async () => {
    listAbortRef.current?.abort()
    const controller = new AbortController()
    listAbortRef.current = controller

    const requestId = ++listRequestId.current
    setListLoadState('loading')
    setListError(null)
    setListData(null)

    try {
      const data = await listManageUsers(
        {
          search: debouncedSearch,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          page,
        },
        controller.signal,
      )
      if (requestId !== listRequestId.current) {
        return
      }
      setListData(data)
      setFilterOptions(data.filter_options)
      setAccessState('allowed')
      setListLoadState('ready')
    } catch (error: unknown) {
      if (controller.signal.aborted || requestId !== listRequestId.current) {
        return
      }
      if (error instanceof ApiError && error.status === 403) {
        setAccessState('denied')
        setListLoadState('ready')
        setListData(null)
        return
      }
      const message =
        error instanceof ApiError
          ? error.message
          : 'The user list could not be loaded. Try again.'
      setListError(message)
      setListLoadState('error')
      setListData(null)
    }
  }, [debouncedSearch, roleFilter, statusFilter, page])

  useEffect(() => {
    if (!authUserId) {
      return
    }
    void loadUsers()
    return () => {
      listAbortRef.current?.abort()
    }
  }, [authUserId, loadUsers])

  useEffect(() => {
    if (!authUserId) {
      return
    }
    const controller = new AbortController()

    void (async () => {
      try {
        const profile = await getMyProfile(controller.signal)
        if (controller.signal.aborted) {
          return
        }
        setHeaderProfile(profile)
        if (!profile.avatar_url) {
          setAvatarObjectUrl(null)
          return
        }
        const blob = await fetchAuthenticatedImage(profile.avatar_url, controller.signal)
        if (controller.signal.aborted) {
          return
        }
        const objectUrl = URL.createObjectURL(blob)
        setAvatarObjectUrl((previous) => {
          if (previous) {
            URL.revokeObjectURL(previous)
          }
          return objectUrl
        })
      } catch {
        if (!controller.signal.aborted) {
          setAvatarObjectUrl((previous) => {
            if (previous) {
              URL.revokeObjectURL(previous)
            }
            return null
          })
        }
      }
    })()

    return () => {
      controller.abort()
    }
  }, [authUserId])

  const range = useMemo(() => resultRange(listData), [listData])

  const roleOptions = filterOptions.roles
  const statusOptions = filterOptions.statuses

  const totalPages = listData ? Math.max(1, Math.ceil(listData.total / listData.page_size)) : 1
  const canGoPrev = page > 1 && listLoadState === 'ready' && accessState === 'allowed'
  const canGoNext =
    listData !== null &&
    page < totalPages &&
    listLoadState === 'ready' &&
    accessState === 'allowed' &&
    listData.total > 0

  const openInviteDialog = () => {
    setInviteFeedback(null)
    resetInviteForm({ email: '' })
    setInviteOpen(true)
  }

  const closeInviteDialog = () => {
    setInviteOpen(false)
  }

  const onSubmitInvitation = async (values: InviteEmailValues) => {
    setInviteFeedback(null)
    try {
      const response = await submitUserInvitation(values.email.trim())
      setInviteFeedback({
        type: 'success',
        message: `Invitation submitted for ${response.email}.`,
      })
      resetInviteForm({ email: '' })
      setInviteOpen(false)
    } catch (error: unknown) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'The invitation could not be submitted. Try again.'
      setInviteFeedback({ type: 'error', message })
    }
  }

  const onToggleUserAccess = async (user: ManageUserRow, enabled: boolean) => {
    const nextStatus: ManageUserStatus = enabled ? 'active' : 'inactive'
    if (nextStatus === user.status) {
      return
    }

    setRowStatusErrors((previous) => {
      const next = { ...previous }
      delete next[user.id]
      return next
    })

    setStatusSavingIds((previous) => new Set(previous).add(user.id))

    try {
      await patchManageUserStatus(user.id, nextStatus)
      await loadUsers()
    } catch (error: unknown) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Account status could not be updated. Try again.'
      setRowStatusErrors((previous) => ({ ...previous, [user.id]: message }))
    } finally {
      setStatusSavingIds((previous) => {
        const next = new Set(previous)
        next.delete(user.id)
        return next
      })
    }
  }

  const headerInitials = useMemo(
    () => initialsFromProfile(headerProfile, username),
    [headerProfile, username],
  )

  const showTableShell = accessState !== 'denied' && listLoadState !== 'error'

  return (
    <div className="profile-workspace">
      <ProfileWorkspaceHeader avatarSrc={avatarObjectUrl} avatarInitials={headerInitials} />
      <main className="profile-workspace__main manage-users">
        <header className="manage-users__intro">
          <div>
            <h1 className="manage-users__title">Manage users</h1>
            <p className="manage-users__lead">
              Review team members, send invitations, and control account access.
            </p>
          </div>
          {accessState === 'allowed' ? (
            <Button type="button" variant="primary" onClick={openInviteDialog}>
              Invite user
            </Button>
          ) : null}
        </header>

        {inviteFeedback && !inviteOpen ? (
          <p
            className={`manage-users__feedback manage-users__feedback--${inviteFeedback.type}`}
            role={inviteFeedback.type === 'error' ? 'alert' : 'status'}
          >
            {inviteFeedback.message}
          </p>
        ) : null}

        {accessState === 'denied' ? (
          <div className="profile-panel profile-panel--error manage-users__denied" role="alert">
            <h2 className="profile-panel__title">Access denied</h2>
            <p className="profile-panel__error">
              You do not have permission to manage users.
            </p>
          </div>
        ) : null}

        {accessState !== 'denied' ? (
          <>
            <div className="manage-users__toolbar">
              <div className="manage-users__search">
                <label className="visually-hidden" htmlFor="manage-users-search">
                  Search users
                </label>
                <div className="manage-users__search-wrap">
                  <svg className="manage-users__search-icon" aria-hidden viewBox="0 0 20 20" fill="none">
                    <path
                      d="M9.167 15.833a6.667 6.667 0 1 0 0-13.333 6.667 6.667 0 0 0 0 13.333ZM17.5 17.5l-3.625-3.625"
                      stroke="currentColor"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <input
                    id="manage-users-search"
                    type="search"
                    placeholder="Search by name or email"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    autoComplete="off"
                  />
                </div>
              </div>
              <div className="manage-users__filter">
                <label htmlFor="manage-users-role">Role</label>
                <select
                  id="manage-users-role"
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                >
                  <option value="">All roles</option>
                  {roleOptions.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              <div className="manage-users__filter">
                <label htmlFor="manage-users-status">Status</label>
                <select
                  id="manage-users-status"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as '' | ManageUserStatus)
                  }
                >
                  <option value="">All statuses</option>
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status === 'active' ? 'Active' : 'Inactive'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {listLoadState === 'error' ? (
              <div className="profile-panel profile-panel--error" role="alert">
                <h2 className="profile-panel__title">Unable to load users</h2>
                <p className="profile-panel__error">{listError}</p>
                <Button type="button" variant="primary" onClick={() => void loadUsers()}>
                  Try again
                </Button>
              </div>
            ) : null}

            {showTableShell ? (
              <section className="profile-panel manage-users__panel" aria-labelledby="users-table-heading">
                <h2 id="users-table-heading" className="visually-hidden">
                  User list
                </h2>
                <div className="manage-users__table-wrap">
                  <table className="manage-users__table">
                    <thead>
                      <tr>
                        <th scope="col">User ID</th>
                        <th scope="col">User</th>
                        <th scope="col">Email</th>
                        <th scope="col">Role</th>
                        <th scope="col">Last active</th>
                        <th scope="col">Account access</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listLoadState === 'loading' || listLoadState === 'idle' ? (
                        <tr>
                          <td colSpan={6} className="manage-users__loading-cell" role="status">
                            Loading users…
                          </td>
                        </tr>
                      ) : null}
                      {listLoadState === 'ready' && listData?.results.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="manage-users__empty">
                            No users match your search and filters.
                          </td>
                        </tr>
                      ) : null}
                      {listLoadState === 'ready' && listData
                        ? listData.results.map((user) => (
                            <UserRow
                              key={user.id}
                              user={user}
                              saving={statusSavingIds.has(user.id)}
                              statusError={rowStatusErrors[user.id]}
                              onToggleAccess={(enabled) => void onToggleUserAccess(user, enabled)}
                            />
                          ))
                        : null}
                    </tbody>
                  </table>
                </div>
                <footer className="manage-users__footer">
                  <p className="manage-users__range" aria-live="polite">
                    Showing {range.start}–{range.end} of {range.total} users
                  </p>
                  <div className="manage-users__pagination">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!canGoPrev}
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                    >
                      Prev
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!canGoNext}
                      onClick={() => setPage((current) => current + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </footer>
              </section>
            ) : null}
          </>
        ) : null}

        {inviteOpen ? (
          <InviteUserDialog
            onClose={closeInviteDialog}
            onSubmit={handleInviteSubmit(onSubmitInvitation)}
            registerInvite={registerInvite}
            inviteErrors={inviteErrors}
            inviteSubmitting={inviteSubmitting}
            feedback={inviteFeedback}
          />
        ) : null}
      </main>
    </div>
  )
}

type UserRowProps = {
  user: ManageUserRow
  saving: boolean
  statusError?: string
  onToggleAccess: (enabled: boolean) => void
}

function UserRow({ user, saving, statusError, onToggleAccess }: UserRowProps) {
  const enabled = user.status === 'active'
  const switchId = useId()

  return (
    <tr>
      <td className="manage-users__mono">{user.id}</td>
      <td>
        <div className="manage-users__user-cell">
          <span className="manage-users__row-avatar" aria-hidden>
            {manageUserInitials(user)}
          </span>
          <span className="manage-users__user-name">{manageUserDisplayName(user)}</span>
        </div>
      </td>
      <td>{user.email}</td>
      <td className="manage-users__role">{displayRole(user.role)}</td>
      <td>{formatRelativeTime(user.last_active_at)}</td>
      <td>
        <div className="manage-users__access">
          <span
            className={`manage-users__status-label manage-users__status-label--${user.status}`}
          >
            {enabled ? 'Enabled' : 'Disabled'}
          </span>
          <label className="manage-users__switch" htmlFor={switchId}>
            <input
              id={switchId}
              className="manage-users__switch-input"
              type="checkbox"
              role="switch"
              checked={enabled}
              disabled={saving}
              aria-label={`Account access for ${manageUserDisplayName(user)}`}
              onChange={(event) => onToggleAccess(event.target.checked)}
            />
            <span className="manage-users__switch-track" aria-hidden />
            <span className="manage-users__switch-label">
              {saving ? 'Saving…' : enabled ? 'On' : 'Off'}
            </span>
          </label>
          {statusError ? (
            <p className="manage-users__row-error" role="alert">
              {statusError}
            </p>
          ) : null}
        </div>
      </td>
    </tr>
  )
}

type InviteUserDialogProps = {
  onClose: () => void
  onSubmit: () => void
  registerInvite: UseFormRegister<InviteEmailValues>
  inviteErrors: FieldErrors<InviteEmailValues>
  inviteSubmitting: boolean
  feedback: { type: 'success' | 'error'; message: string } | null
}

function InviteUserDialog({
  onClose,
  onSubmit,
  registerInvite,
  inviteErrors,
  inviteSubmitting,
  feedback,
}: InviteUserDialogProps) {
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div className="manage-users__dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <dialog
        className="manage-users__dialog"
        open
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onMouseDown={(event) => event.stopPropagation()}
        onCancel={(event) => {
          event.preventDefault()
          onClose()
        }}
      >
        <h2 id={titleId} className="manage-users__dialog-title">
          Invite user
        </h2>
        <p id={descriptionId} className="manage-users__dialog-lead">
          Send an invitation email to add a new team member with standard access.
        </p>
        <form className="form" onSubmit={onSubmit} noValidate>
          <div className="form__field">
            <label htmlFor="invite-email">Email address</label>
            <input
              id="invite-email"
              type="email"
              autoComplete="email"
              aria-invalid={inviteErrors.email ? true : undefined}
              aria-describedby={inviteErrors.email ? 'invite-email-error' : undefined}
              {...registerInvite('email')}
            />
            <FieldError id="invite-email-error" message={inviteErrors.email?.message} />
          </div>
          {feedback?.type === 'error' ? (
            <p className="form__submit-error" role="alert">
              {feedback.message}
            </p>
          ) : null}
          <div className="manage-users__dialog-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={inviteSubmitting}>
              {inviteSubmitting ? 'Submitting…' : 'Send invitation'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  )
}