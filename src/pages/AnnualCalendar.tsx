import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import {
  fetchCalendarActivities,
  fetchCalendarActivityDetail,
  fetchCalendarAnnotations,
} from '../api/calendar'
import { fetchMyProfile } from '../api/profile'
import { PREVIEW_AVATAR_SRC } from '../api/previewData'
import type {
  CalendarActivity,
  CalendarActivityDetailResponse,
  CalendarAnnotationsResponse,
  CalendarOverlay,
} from '../api/types'
import { ActivityDetailOverlay } from '../components/calendar/ActivityDetailOverlay'
import { useAuthStore } from '../auth/authStore'
import { useManageUsersPermission } from '../auth/permissions'
import { UserAvatar } from '../components/marketing/UserAvatar'
import { isDesignPreview } from '../config/env'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  activitiesForDate,
  buildYearMonthGrids,
  formatActivityDateRange,
  formatAnnualYearLabel,
  yearBounds,
  WEEKDAY_LABELS_MON_FIRST,
} from '../utils/calendarYear'
import { parseIsoDateLocal } from '../utils/calendarWeek'
import '../styles/my-profile.css'
import '../styles/annual-calendar.css'

type ActivityFilter = 'content' | null

type ActivitiesLoadState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; count: number; activities: CalendarActivity[] }
  | { kind: 'empty'; activities: CalendarActivity[] }
  | { kind: 'error'; message: string }

type AnnotationsLoadState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: CalendarAnnotationsResponse }
  | { kind: 'error'; message: string }

type DetailLoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; data: CalendarActivityDetailResponse }
  | { kind: 'error'; message: string }

function initialDisplayYear(): number {
  if (isDesignPreview()) {
    return 2026
  }
  return new Date().getFullYear()
}

function iconForActivity(activity: CalendarActivity): string {
  if (activity.activity_type === 'promotion') {
    return '/assets/week-calendar/icon-e-learning.svg'
  }
  if (activity.activity_type === 'content') {
    return '/assets/week-calendar/icon-envelope.svg'
  }
  return '/assets/week-calendar/icon-document.svg'
}

function formatOverlayRangeLabel(startDate: string, endDate: string): string {
  const start = parseIsoDateLocal(startDate)
  const end = parseIsoDateLocal(endDate)
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
  return `${monthDay.format(start)} - ${monthDay.format(end)}`
}

function overlayBarHeightForYear(
  overlay: CalendarOverlay,
  yearStart: string,
  yearEnd: string,
): number {
  const spanStart = overlay.start_date > yearStart ? overlay.start_date : yearStart
  const spanEnd = overlay.end_date < yearEnd ? overlay.end_date : yearEnd
  const start = parseIsoDateLocal(spanStart)
  const end = parseIsoDateLocal(spanEnd)
  const days =
    Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
  return Math.min(480, Math.max(48, days * 3))
}

export function AnnualCalendar() {
  const signOut = useAuthStore((state) => state.signOut)
  const canManageUsers = useManageUsersPermission()
  const [displayYear, setDisplayYear] = useState(initialDisplayYear)
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>(null)
  const [activitiesState, setActivitiesState] = useState<ActivitiesLoadState>({ kind: 'idle' })
  const [annotationsState, setAnnotationsState] = useState<AnnotationsLoadState>({ kind: 'idle' })
  const [accessDenied, setAccessDenied] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [overlayOpen, setOverlayOpen] = useState(false)
  const [detailState, setDetailState] = useState<DetailLoadState | null>(null)
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null)
  const loadRequestId = useRef(0)
  const detailRequestId = useRef(0)
  const detailAbortRef = useRef<AbortController | null>(null)

  const bounds = useMemo(() => yearBounds(displayYear), [displayYear])
  const yearLabel = useMemo(() => formatAnnualYearLabel(displayYear), [displayYear])
  const monthGrids = useMemo(() => buildYearMonthGrids(displayYear), [displayYear])

  const loadCalendar = useCallback(async () => {
    const requestId = loadRequestId.current + 1
    loadRequestId.current = requestId
    setActivitiesState({ kind: 'loading' })
    setAnnotationsState({ kind: 'loading' })
    setAccessDenied(false)

    const activityQuery = {
      start: bounds.start,
      end: bounds.end,
      ...(activityFilter ? { activity_type: activityFilter } : {}),
    }
    const annotationQuery = { start_date: bounds.start, end_date: bounds.end }

    const [activitiesResult, annotationsResult] = await Promise.allSettled([
      fetchCalendarActivities(activityQuery),
      fetchCalendarAnnotations(annotationQuery),
    ])

    if (requestId !== loadRequestId.current) {
      return
    }

    const denied =
      (activitiesResult.status === 'rejected' &&
        activitiesResult.reason instanceof ApiError &&
        activitiesResult.reason.status === 403) ||
      (annotationsResult.status === 'rejected' &&
        annotationsResult.reason instanceof ApiError &&
        annotationsResult.reason.status === 403)

    if (denied) {
      setAccessDenied(true)
      setActivitiesState({ kind: 'idle' })
      setAnnotationsState({ kind: 'idle' })
      return
    }

    if (activitiesResult.status === 'fulfilled') {
      const activities = activitiesResult.value
      if (activities.count === 0) {
        setActivitiesState({ kind: 'empty', activities: [] })
      } else {
        setActivitiesState({
          kind: 'ready',
          count: activities.count,
          activities: activities.results,
        })
      }
    } else {
      const error = activitiesResult.reason
      const message =
        error instanceof ApiError
          ? humanizeApiErrorMessage(error.message)
          : 'Could not load calendar data.'
      setActivitiesState({ kind: 'error', message })
    }

    if (annotationsResult.status === 'fulfilled') {
      setAnnotationsState({ kind: 'ready', data: annotationsResult.value })
    } else {
      const error = annotationsResult.reason
      const message =
        error instanceof ApiError
          ? humanizeApiErrorMessage(error.message)
          : 'Could not load calendar annotations.'
      setAnnotationsState({ kind: 'error', message })
    }
  }, [activityFilter, bounds.end, bounds.start])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (isDesignPreview()) {
        return
      }
      try {
        const profile = await fetchMyProfile()
        if (!cancelled) {
          setAvatarUrl(profile.avatar_url)
        }
      } catch {
        if (!cancelled) {
          setAvatarUrl(null)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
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
        setMenuOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [menuOpen])

  const activitiesList = useMemo(() => {
    if (activitiesState.kind === 'ready' || activitiesState.kind === 'empty') {
      return activitiesState.activities
    }
    return []
  }, [activitiesState])

  const observancesByIso = useMemo(() => {
    const map = new Map<string, string[]>()
    if (annotationsState.kind === 'ready') {
      for (const observance of annotationsState.data.observances) {
        const list = map.get(observance.date) ?? []
        list.push(observance.name)
        map.set(observance.date, list)
      }
    }
    return map
  }, [annotationsState])

  const overlays =
    annotationsState.kind === 'ready' ? annotationsState.data.overlays : ([] as CalendarOverlay[])

  const activitiesReady =
    activitiesState.kind === 'ready' || activitiesState.kind === 'empty'

  const closeDetailOverlay = useCallback(() => {
    detailAbortRef.current?.abort()
    detailAbortRef.current = null
    setOverlayOpen(false)
    setDetailState(null)
  }, [])

  const openActivityDetail = useCallback(
    async (activity: CalendarActivity, trigger: HTMLButtonElement) => {
      lastTriggerRef.current = trigger
      setOverlayOpen(true)
      setDetailState({ kind: 'loading' })

      detailAbortRef.current?.abort()
      const controller = new AbortController()
      detailAbortRef.current = controller
      const requestId = detailRequestId.current + 1
      detailRequestId.current = requestId

      try {
        const data = await fetchCalendarActivityDetail(activity.id, controller.signal)
        if (requestId !== detailRequestId.current) {
          return
        }
        setDetailState({ kind: 'ready', data })
      } catch (error: unknown) {
        if (controller.signal.aborted) {
          return
        }
        if (requestId !== detailRequestId.current) {
          return
        }
        if (error instanceof ApiError && error.status === 401) {
          closeDetailOverlay()
          signOut()
          return
        }
        const message =
          error instanceof ApiError
            ? humanizeApiErrorMessage(error.message)
            : 'Could not load activity details.'
        setDetailState({ kind: 'error', message })
      }
    },
    [closeDetailOverlay, signOut],
  )

  const headerAvatarSrc = isDesignPreview() ? PREVIEW_AVATAR_SRC : undefined

  return (
    <div className="wc-page ac-page">
      <header className="wc-top-header">
        <div className="wc-top-header__inner">
          <div className="wc-top-header__brand">
            <img
              className="wc-top-header__logo"
              src="/assets/my-profile/chukar-logo.png"
              alt=""
              width={54}
              height={50}
            />
            <div>
              <p className="wc-top-header__title">Marketing Calendar </p>
              <p className="wc-top-header__tagline">Plan · Create · Track · Grow</p>
            </div>
          </div>
          <div className="wc-top-header__actions">
            <div className="wc-pill-btn wc-pill-btn--historical" aria-hidden>
              <img src="/assets/week-calendar/icon-historical.svg" alt="" width={16} height={16} />
              Historical View
              <span className="wc-switch" />
            </div>
            <AnnualAccountMenu
              canManageUsers={canManageUsers}
              headerAvatarSrc={headerAvatarSrc}
              avatarUrl={avatarUrl}
              menuId={menuId}
              menuOpen={menuOpen}
              menuRef={menuRef}
              triggerRef={triggerRef}
              setMenuOpen={setMenuOpen}
              signOut={signOut}
            />
          </div>
        </div>
      </header>

      <AnnualToolbar
        yearLabel={yearLabel}
        displayYear={displayYear}
        setDisplayYear={setDisplayYear}
        activityFilter={activityFilter}
        setActivityFilter={setActivityFilter}
      />

      <main className="wc-main">
        <div className="wc-main__inner">
          {accessDenied ? (
            <div
              className="wc-status wc-status--error wc-access-denied"
              role="alert"
              aria-labelledby="wc-access-denied-heading"
            >
              <h1 id="wc-access-denied-heading">Access restricted</h1>
              <p>You do not have permission to access calendar data.</p>
            </div>
          ) : null}
          {!accessDenied && activitiesState.kind === 'loading' ? (
            <p className="wc-status wc-status--loading" role="status" aria-live="polite">
              Loading calendar…
            </p>
          ) : null}
          {!accessDenied && activitiesState.kind === 'error' ? (
            <p className="wc-status wc-status--error" role="alert">
              {activitiesState.message}
            </p>
          ) : null}
          {!accessDenied && activitiesState.kind === 'empty' ? (
            <p className="wc-status wc-status--empty" role="status">
              No scheduled activities this year.
            </p>
          ) : null}
          {!accessDenied && annotationsState.kind === 'error' ? (
            <div className="wc-status wc-status--error wc-annotations-error" role="alert">
              <p>{annotationsState.message}</p>
              <button type="button" className="wc-retry-btn" onClick={() => void loadCalendar()}>
                Retry
              </button>
            </div>
          ) : null}

          {!accessDenied ? (
          <div className="wc-calendar-block">
            <div className="wc-grid-shell ac-grid-shell">
              <AnnualOverlayRail overlays={overlays} yearStart={bounds.start} yearEnd={bounds.end} />
              <section className="ac-year-panel" aria-labelledby="ac-year-calendar-heading">
                <div className="ac-months-grid">
                  {monthGrids.map((month) => (
                    <MonthBlock
                      key={`${month.year}-${month.monthIndex}`}
                      month={month}
                      observancesByIso={observancesByIso}
                      activities={activitiesList}
                      showActivities={activitiesReady}
                      onSelectActivity={openActivityDetail}
                    />
                  ))}
                </div>
              </section>
            </div>
          </div>
          ) : null}
        </div>
      </main>

      <ActivityDetailOverlay
        open={overlayOpen}
        state={detailState ?? { kind: 'loading' }}
        onClose={closeDetailOverlay}
        returnFocusRef={lastTriggerRef}
      />
    </div>
  )
}

type AnnualAccountMenuProps = {
  canManageUsers: boolean
  headerAvatarSrc: string | undefined
  avatarUrl: string | null
  menuId: string
  menuOpen: boolean
  menuRef: RefObject<HTMLDivElement | null>
  triggerRef: RefObject<HTMLButtonElement | null>
  setMenuOpen: Dispatch<SetStateAction<boolean>>
  signOut: () => void
}

function AnnualAccountMenu(props: AnnualAccountMenuProps) {
  const {
    canManageUsers,
    headerAvatarSrc,
    avatarUrl,
    menuId,
    menuOpen,
    menuRef,
    triggerRef,
    setMenuOpen,
    signOut,
  } = props

  return (
    <div className="wc-account">
      <button
        ref={triggerRef}
        type="button"
        className="wc-account-trigger"
        aria-label="Account menu"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <UserAvatar
          size={32}
          src={headerAvatarSrc}
          avatarUrl={headerAvatarSrc ? undefined : avatarUrl}
          alt=""
        />
        <img
          src="/assets/my-profile/icon-chevron-down.svg"
          alt=""
          width={16}
          height={16}
          aria-hidden
        />
      </button>
      {menuOpen ? (
        <div
          ref={menuRef}
          id={menuId}
          className="mc-header__menu"
          role="menu"
          aria-label="Account"
        >
          <Link
            className="mc-header__menu-item"
            role="menuitem"
            to="/my-profile"
            onClick={() => setMenuOpen(false)}
          >
            My Profile
          </Link>
          <Link
            className="mc-header__menu-item"
            role="menuitem"
            to="/calendar/week"
            onClick={() => setMenuOpen(false)}
          >
            Week calendar
          </Link>
          <Link
            className="mc-header__menu-item"
            role="menuitem"
            to="/calendar/year"
            onClick={() => setMenuOpen(false)}
          >
            Annual calendar
          </Link>
          {canManageUsers ? (
            <Link
              className="mc-header__menu-item"
              role="menuitem"
              to="/manage-users"
              onClick={() => setMenuOpen(false)}
            >
              Manage Users
            </Link>
          ) : null}
          <button
            type="button"
            className="mc-header__menu-item"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false)
              signOut()
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  )
}

type AnnualToolbarProps = {
  yearLabel: string
  displayYear: number
  setDisplayYear: Dispatch<SetStateAction<number>>
  activityFilter: ActivityFilter
  setActivityFilter: Dispatch<SetStateAction<ActivityFilter>>
}

function AnnualToolbar({
  yearLabel,
  displayYear,
  setDisplayYear,
  activityFilter,
  setActivityFilter,
}: AnnualToolbarProps) {
  return (
    <div className="wc-toolbar">
      <div className="wc-toolbar__inner">
        <div className="wc-toolbar__left">
          <div className="wc-toolbar__month-nav">
            <button
              type="button"
              className="wc-icon-btn"
              aria-label="Previous year"
              onClick={() => setDisplayYear(displayYear - 1)}
            >
              <img src="/assets/week-calendar/icon-chevron-left.svg" alt="" width={24} height={24} />
            </button>
            <h1 id="ac-year-calendar-heading" className="wc-toolbar__month-label">
              <span className="wc-visually-hidden">Annual calendar — </span>
              {yearLabel}
            </h1>
            <button
              type="button"
              className="wc-icon-btn"
              aria-label="Next year"
              onClick={() => setDisplayYear(displayYear + 1)}
            >
              <img
                src="/assets/week-calendar/icon-chevron-right.svg"
                alt=""
                width={24}
                height={24}
              />
            </button>
          </div>
        </div>
        <div className="wc-toolbar__right">
          <div className="wc-toolbar__type-filters">
            <button type="button" className="wc-filter-chip" aria-pressed={false}>
              <img src="/assets/week-calendar/icon-megaphone.svg" alt="" width={14} height={14} />
              Promotions
            </button>
            <button
              type="button"
              className={`wc-filter-chip ${activityFilter === 'content' ? 'wc-filter-chip--active' : ''}`}
              aria-pressed={activityFilter === 'content'}
              onClick={() =>
                setActivityFilter((current) => (current === 'content' ? null : 'content'))
              }
            >
              <img src="/assets/week-calendar/icon-document.svg" alt="" width={14} height={14} />
              Content
            </button>
          <button
            type="button"
            className="wc-filter-chip wc-filter-chip--focuses"
            aria-pressed={false}
          >
            <img src="/assets/week-calendar/icon-target.svg" alt="" width={14} height={14} />
            Focuses
          </button>
        </div>
        <span className="wc-toolbar__divider" aria-hidden="true" />
        <button type="button" className="wc-filter-chip wc-filter-chip--filters" aria-disabled>
            <img src="/assets/week-calendar/icon-filter.svg" alt="" width={14} height={14} />
            Filters
          </button>
          <button
            type="button"
            className="wc-filter-chip wc-filter-chip--clear"
            disabled={activityFilter === null}
            onClick={() => setActivityFilter(null)}
          >
            <img src="/assets/week-calendar/icon-clear.svg" alt="" width={14} height={14} />
            Clear
          </button>
        </div>
      </div>
    </div>
  )
}

function AnnualOverlayRail({
  overlays,
  yearStart,
  yearEnd,
}: {
  overlays: CalendarOverlay[]
  yearStart: string
  yearEnd: string
}) {
  if (overlays.length === 0) {
    return null
  }
  return (
    <div className="wc-overlays ac-overlays" aria-label="Campaign overlays">
      {overlays.map((overlay) => (
        <div
          key={overlay.id}
          className="wc-overlay-bar"
          style={{
            backgroundColor: overlay.color,
            minHeight: overlayBarHeightForYear(overlay, yearStart, yearEnd),
          }}
          aria-label={`${overlay.label}, ${formatOverlayRangeLabel(overlay.start_date, overlay.end_date)}`}
        >
          <span className="wc-overlay-bar__dots" aria-hidden>
            <span className="wc-overlay-bar__dot" />
            <span className="wc-overlay-bar__dot" />
            <span className="wc-overlay-bar__dot" />
          </span>
          <span className="ac-overlay-bar__range">
            {formatOverlayRangeLabel(overlay.start_date, overlay.end_date)}
          </span>
          <span className="ac-overlay-bar__label">{overlay.label}</span>
        </div>
      ))}
    </div>
  )
}

function MonthBlock({
  month,
  observancesByIso,
  activities,
  showActivities,
  onSelectActivity,
}: {
  month: ReturnType<typeof buildYearMonthGrids>[number]
  observancesByIso: Map<string, string[]>
  activities: CalendarActivity[]
  showActivities: boolean
  onSelectActivity: (activity: CalendarActivity, trigger: HTMLButtonElement) => void
}) {
  return (
    <article className="ac-month">
      <h2 className="ac-month__title">{month.monthLabel}</h2>
      <div className="ac-month__weekdays" aria-hidden>
        {WEEKDAY_LABELS_MON_FIRST.map((label) => (
          <p key={label} className="ac-month__weekday">
            {label}
          </p>
        ))}
      </div>
      <div className="ac-month__days" role="grid">
        {month.cells.map((cell, index) => {
          if (!cell.iso) {
            return (
              <div
                key={`empty-${month.monthIndex}-${index}`}
                className="ac-month__day ac-month__day--empty"
                role="gridcell"
                aria-hidden
              />
            )
          }
          const dayActivities = showActivities ? activitiesForDate(activities, cell.iso) : []
          const observances = observancesByIso.get(cell.iso) ?? []
          return (
            <div key={cell.iso} className="ac-month__day" role="gridcell">
              <div className="ac-month__day-head">
                <span className="ac-month__day-number">{cell.day}</span>
              </div>
              {observances.map((name) => (
                <span key={name} className="ac-month__observance" title={name}>
                  {name}
                </span>
              ))}
              {dayActivities.map((activity) => (
                <ActivityChip
                  key={activity.id}
                  activity={activity}
                  onSelect={(trigger) => onSelectActivity(activity, trigger)}
                />
              ))}
            </div>
          )
        })}
      </div>
    </article>
  )
}

function ActivityChip({
  activity,
  onSelect,
}: {
  activity: CalendarActivity
  onSelect: (trigger: HTMLButtonElement) => void
}) {
  const typeClass =
    activity.activity_type === 'promotion'
      ? 'ac-activity-chip--promotion'
      : activity.activity_type === 'content'
        ? 'ac-activity-chip--content'
        : 'ac-activity-chip--focus'
  const rangeLabel = formatActivityDateRange(activity.start_date, activity.end_date)
  return (
    <button
      type="button"
      className={`ac-activity-chip ${typeClass}`}
      aria-label={`${activity.title}, ${rangeLabel}, ${activity.campaign_code}`}
      onClick={(event) => onSelect(event.currentTarget)}
    >
      <span className="ac-activity-chip__row">
        <img src={iconForActivity(activity)} alt="" width={12} height={12} aria-hidden />
        <span className="ac-activity-chip__title">{activity.title}</span>
        <span className="wc-menu-dots" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      </span>
      <span className="ac-activity-chip__meta">
        <span>{rangeLabel}</span>
        <span>{activity.campaign_code}</span>
      </span>
    </button>
  )
}