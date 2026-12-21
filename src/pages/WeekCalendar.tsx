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
import { fetchCalendarActivities, fetchCalendarAnnotations } from '../api/calendar'
import { fetchMyProfile } from '../api/profile'
import { PREVIEW_AVATAR_SRC } from '../api/previewData'
import type {
  CalendarActivity,
  CalendarAnnotationsResponse,
  CalendarOverlay,
} from '../api/types'
import { useAuthStore } from '../auth/authStore'
import { useManageUsersPermission } from '../auth/permissions'
import { UserAvatar } from '../components/marketing/UserAvatar'
import { isDesignPreview } from '../config/env'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  activityWeekSpan,
  addDaysLocal,
  assignWeekSpanLanes,
  formatActivityRangeShort,
  formatMonthYearLabel,
  isMultiDayInWeek,
  parseIsoDateLocal,
  startOfWeekMonday,
  toIsoDateLocal,
  weekRangeFromMonday,
  WEEK_SPAN_LANE_ROW_HEIGHT,
  type WeekSpan,
} from '../utils/calendarWeek'
import '../styles/my-profile.css'
import '../styles/week-calendar.css'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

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

function initialWeekMonday(): Date {
  if (isDesignPreview()) {
    return startOfWeekMonday(new Date(2026, 8, 1))
  }
  return startOfWeekMonday(new Date())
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

function ActivityCard({ activity }: { activity: CalendarActivity }) {
  const typeClass =
    activity.activity_type === 'promotion'
      ? 'wc-activity-card--promotion'
      : 'wc-activity-card--content'

  return (
    <article
      className={`wc-activity-card ${typeClass}`}
      aria-label={`${activity.title}, ${activity.campaign_code}`}
    >
      <div className="wc-activity-card__row">
        <img src={iconForActivity(activity)} alt="" width={14} height={14} aria-hidden />
        <p className="wc-activity-card__title">{activity.title}</p>
        <span className="wc-menu-dots" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      </div>
      <div className="wc-activity-card__meta">
        <span className="wc-activity-card__code">{activity.campaign_code}</span>
      </div>
    </article>
  )
}

function overlayBarHeight(
  overlay: CalendarOverlay,
  weekStart: string,
  weekEnd: string,
): number {
  const spanStart = overlay.start_date > weekStart ? overlay.start_date : weekStart
  const spanEnd = overlay.end_date < weekEnd ? overlay.end_date : weekEnd
  const start = parseIsoDateLocal(spanStart)
  const end = parseIsoDateLocal(spanEnd)
  const days =
    Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / 86400000) + 1,
    )
  return Math.min(360, Math.max(72, days * 24))
}

function OverlayBar({
  overlay,
  weekStart,
  weekEnd,
}: {
  overlay: CalendarOverlay
  weekStart: string
  weekEnd: string
}) {
  return (
    <div
      className="wc-overlay-bar"
      style={{
        backgroundColor: overlay.color,
        minHeight: overlayBarHeight(overlay, weekStart, weekEnd),
      }}
      title={overlay.label}
      aria-label={overlay.label}
    >
      <span className="wc-overlay-bar__dots" aria-hidden>
        <span className="wc-overlay-bar__dot" />
        <span className="wc-overlay-bar__dot" />
        <span className="wc-overlay-bar__dot" />
      </span>
      <span>{overlay.label}</span>
    </div>
  )
}

function SpanningPromotionCard({
  activity,
  span,
  lane,
  columnCount,
}: {
  activity: CalendarActivity
  span: WeekSpan
  lane: number
  columnCount: number
}) {
  const leftPercent = (span.startColumn / columnCount) * 100
  const widthPercent = ((span.endColumn - span.startColumn + 1) / columnCount) * 100
  const rangeLabel = formatActivityRangeShort(activity.start_date, activity.end_date)

  return (
    <div
      className="wc-span-card wc-span-card--promotion"
      style={{
        left: `${leftPercent}%`,
        width: `${widthPercent}%`,
        top: lane * WEEK_SPAN_LANE_ROW_HEIGHT,
      }}
    >
      <div className="wc-span-card__content">
        <p className="wc-span-card__title">{activity.title}</p>
        <div className="wc-span-card__meta">
          <span>{rangeLabel}</span>
          <span>{activity.campaign_code}</span>
        </div>
      </div>
    </div>
  )
}

function formatActivityCount(count: number): string {
  return `${count} ${count === 1 ? 'activity' : 'activities'}`
}

export function WeekCalendar() {
  const signOut = useAuthStore((state) => state.signOut)
  const canManageUsers = useManageUsersPermission()
  const [weekMonday, setWeekMonday] = useState<Date>(initialWeekMonday)
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>(null)
  const [activitiesState, setActivitiesState] = useState<ActivitiesLoadState>({ kind: 'idle' })
  const [annotationsState, setAnnotationsState] = useState<AnnotationsLoadState>({ kind: 'idle' })
  const [accessDenied, setAccessDenied] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const week = useMemo(() => weekRangeFromMonday(weekMonday), [weekMonday])
  const monthLabel = useMemo(() => formatMonthYearLabel(weekMonday), [weekMonday])

  const loadRequestId = useRef(0)

  const loadCalendar = useCallback(async () => {
    const requestId = loadRequestId.current + 1
    loadRequestId.current = requestId
    setActivitiesState({ kind: 'loading' })
    setAnnotationsState({ kind: 'loading' })
    setAccessDenied(false)

    const activityQuery = {
      start: week.start,
      end: week.end,
      ...(activityFilter ? { activity_type: activityFilter } : {}),
    }
    const annotationQuery = { start_date: week.start, end_date: week.end }

    const activitiesPromise = fetchCalendarActivities(activityQuery)
    const annotationsPromise = fetchCalendarAnnotations(annotationQuery)

    const [activitiesResult, annotationsResult] = await Promise.allSettled([
      activitiesPromise,
      annotationsPromise,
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
  }, [activityFilter, week.end, week.start])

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

  const spanningActivities = useMemo(() => {
    if (activitiesState.kind !== 'ready' && activitiesState.kind !== 'empty') {
      return [] as Array<{ activity: CalendarActivity; span: WeekSpan; lane: number }>
    }
    const list =
      activitiesState.kind === 'ready' ? activitiesState.activities : activitiesState.activities
    const spans = list
      .map((activity) => {
        const span = activityWeekSpan(activity.start_date, activity.end_date, week.days)
        if (!span || !isMultiDayInWeek(span)) {
          return null
        }
        return { activity, span }
      })
      .filter((item): item is { activity: CalendarActivity; span: WeekSpan } => item !== null)
    return assignWeekSpanLanes(spans)
  }, [activitiesState, week.days])

  const singleDayByIso = useMemo(() => {
    const map = new Map<string, CalendarActivity[]>()
    for (const day of week.days) {
      map.set(toIsoDateLocal(day), [])
    }
    if (activitiesState.kind !== 'ready' && activitiesState.kind !== 'empty') {
      return map
    }
    const list =
      activitiesState.kind === 'ready' ? activitiesState.activities : activitiesState.activities
    for (const activity of list) {
      const span = activityWeekSpan(activity.start_date, activity.end_date, week.days)
      if (!span) {
        continue
      }
      if (isMultiDayInWeek(span)) {
        continue
      }
      const iso = span.spanStartIso
      const bucket = map.get(iso)
      if (bucket) {
        bucket.push(activity)
      }
    }
    return map
  }, [activitiesState, week.days])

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

  const showActivityCount =
    activitiesState.kind === 'ready' || activitiesState.kind === 'empty'
  const activityCount =
    activitiesState.kind === 'ready'
      ? activitiesState.count
      : activitiesState.kind === 'empty'
        ? 0
        : null

  const headerAvatarSrc = isDesignPreview() ? PREVIEW_AVATAR_SRC : undefined

  return (
    <div className="wc-page">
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
          <CardAccountMenu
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

      <CalendarToolbar
        monthLabel={monthLabel}
        setWeekMonday={setWeekMonday}
        activityFilter={activityFilter}
        setActivityFilter={setActivityFilter}
        showActivityCount={showActivityCount}
        activityCount={activityCount}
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
            No scheduled activities this week.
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
          <CalendarWeekGrid
            week={week}
            overlays={overlays}
            spanningActivities={spanningActivities}
            singleDayByIso={singleDayByIso}
            observancesByIso={observancesByIso}
            activitiesReady={
              activitiesState.kind === 'ready' || activitiesState.kind === 'empty'
            }
          />
        ) : null}
        </div>
      </main>
    </div>
  )
}

type CardAccountMenuProps = {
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

function CardAccountMenu({
  canManageUsers,
  headerAvatarSrc,
  avatarUrl,
  menuId,
  menuOpen,
  menuRef,
  triggerRef,
  setMenuOpen,
  signOut,
}: CardAccountMenuProps) {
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

type ToolbarProps = {
  monthLabel: string
  setWeekMonday: Dispatch<SetStateAction<Date>>
  activityFilter: ActivityFilter
  setActivityFilter: Dispatch<SetStateAction<ActivityFilter>>
  showActivityCount: boolean
  activityCount: number | null
}

function CalendarToolbar(props: ToolbarProps) {
  const {
    monthLabel,
    setWeekMonday,
    activityFilter,
    setActivityFilter,
    showActivityCount,
    activityCount,
  } = props

  return (
    <div className="wc-toolbar">
      <div className="wc-toolbar__inner">
      <div className="wc-toolbar__left">
        <div className="wc-toolbar__month-nav">
          <button
            type="button"
            className="wc-icon-btn"
            aria-label="Previous week"
            onClick={() => setWeekMonday((current) => addDaysLocal(current, -7))}
          >
            <img src="/assets/week-calendar/icon-chevron-left.svg" alt="" width={24} height={24} />
          </button>
          <h1 id="wc-week-calendar-heading" className="wc-toolbar__month-label">
            <span className="wc-visually-hidden">Week calendar — </span>
            {monthLabel}
          </h1>
          <button
            type="button"
            className="wc-icon-btn"
            aria-label="Next week"
            onClick={() => setWeekMonday((current) => addDaysLocal(current, 7))}
          >
            <img src="/assets/week-calendar/icon-chevron-right.svg" alt="" width={24} height={24} />
          </button>
          <button
            type="button"
            className="wc-today-btn"
            onClick={() => setWeekMonday(initialWeekMonday())}
          >
            Today
          </button>
          {showActivityCount && activityCount !== null ? (
            <span className="wc-activity-count" aria-live="polite">
              {formatActivityCount(activityCount)}
            </span>
          ) : null}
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
        <span className="wc-toolbar__divider" aria-hidden />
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

type GridProps = {
  week: ReturnType<typeof weekRangeFromMonday>
  overlays: CalendarOverlay[]
  spanningActivities: Array<{ activity: CalendarActivity; span: WeekSpan; lane: number }>
  singleDayByIso: Map<string, CalendarActivity[]>
  observancesByIso: Map<string, string[]>
  activitiesReady: boolean
}

function CalendarWeekGrid({
  week,
  overlays,
  spanningActivities,
  singleDayByIso,
  observancesByIso,
  activitiesReady,
}: GridProps) {
  return (
    <div className="wc-calendar-block">
      <div className="wc-grid-shell">
      <ArchiveOverlays overlays={overlays} weekStart={week.start} weekEnd={week.end} />
      <section className="wc-calendar-panel" aria-labelledby="wc-week-calendar-heading">
        <div className="wc-weekdays" role="row">
          {WEEKDAY_LABELS.map((label, index) => (
            <p
              key={label}
              className={`wc-weekday${index === 0 ? ' wc-weekday--first' : ''}${index === 6 ? ' wc-weekday--last' : ''}`}
              role="columnheader"
            >
              {label}
            </p>
          ))}
        </div>
        <div className="wc-week-body">
          {activitiesReady && spanningActivities.length > 0 ? (
            <div
              className="wc-span-lane"
              aria-label="Multi-day activities"
              style={{
                height:
                  (Math.max(...spanningActivities.map((item) => item.lane)) + 1) *
                    WEEK_SPAN_LANE_ROW_HEIGHT +
                  8,
              }}
            >
              {spanningActivities.map(({ activity, span, lane }) => (
                <SpanningPromotionCard
                  key={activity.id}
                  activity={activity}
                  span={span}
                  lane={lane}
                  columnCount={7}
                />
              ))}
            </div>
          ) : null}
          <div className="wc-days-row">
            {week.days.map((day) => {
              const iso = toIsoDateLocal(day)
              const observances = observancesByIso.get(iso) ?? []
              const activities = singleDayByIso.get(iso) ?? []
              const isOutsideSeptember = day.getMonth() === 7
              return (
                <CalendarDayCell
                  key={iso}
                  day={day}
                  observances={observances}
                  activities={activities}
                  muted={isOutsideSeptember}
                  showActivities={activitiesReady}
                />
              )
            })}
          </div>
        </div>
      </section>
      </div>
    </div>
  )
}

function ArchiveOverlays({
  overlays,
  weekStart,
  weekEnd,
}: {
  overlays: CalendarOverlay[]
  weekStart: string
  weekEnd: string
}) {
  return (
    <div className="wc-overlays" aria-label={overlays.length > 0 ? 'Campaign overlays' : undefined}>
      {overlays.map((overlay) => (
        <OverlayBar
          key={overlay.id}
          overlay={overlay}
          weekStart={weekStart}
          weekEnd={weekEnd}
        />
      ))}
    </div>
  )
}

function CalendarDayCell({
  day,
  observances,
  activities,
  muted,
  showActivities,
}: {
  day: Date
  observances: string[]
  activities: CalendarActivity[]
  muted: boolean
  showActivities: boolean
}) {
  return (
    <div
      className={`wc-day-cell${muted ? ' wc-day-cell--muted' : ''}`}
      role="gridcell"
      aria-label={day.toDateString()}
    >
      <div className="wc-day-head">
        <div className="wc-day-head__left">
          <span className="wc-day-number">{day.getDate()}</span>
          {observances.map((name) => (
            <span key={name} className="wc-observance" title={name}>
              {name}
            </span>
          ))}
        </div>
      </div>
      {showActivities ? (
        <div className="wc-day-activities">
          {activities.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
      ) : null}
    </div>
  )
}