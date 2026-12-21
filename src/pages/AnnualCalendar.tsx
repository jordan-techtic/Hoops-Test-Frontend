import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, registerSessionInvalidatedListener } from '../api/client'
import {
  fetchCalendarActivities,
  fetchCalendarActivityDetail,
  fetchCalendarAnnotations,
} from '../api/calendar'
import { PREVIEW_ANNUAL_OVERLAY_ACTIVITY_ID } from '../api/previewCalendarData'
import { fetchMyProfile } from '../api/profile'
import type {
  CalendarActivity,
  CalendarActivityDetailResponse,
  CalendarActivityType,
  ProfileResponse,
} from '../api/types'
import { ActivityDetailOverlay } from '../components/calendar/ActivityDetailOverlay'
import { WeekCalendarHeader } from '../components/marketing/WeekCalendarHeader'
import { isDesignPreview } from '../config/env'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  buildMonthWeeks,
  formatAnnualYearLabel,
  formatIsoDateOnly,
  getDefaultDisplayYear,
  isDayInMonth,
  monthDividerLabel,
  yearDateRange,
} from '../utils/annualCalendarDates'
import {
  activityEndDate,
  activityOverlapsDay,
  formatOverlayRange,
  formatShortMonthDay,
  isToday,
  parseIsoDateOnly,
  startOfWeekMonday,
} from '../utils/weekCalendarDates'
import { layoutWeekSpanLanes } from '../utils/calendarSpanLanes'
import '../styles/my-profile.css'
import '../styles/week-calendar.css'
import '../styles/annual-calendar.css'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

type LoadState = 'loading' | 'ready' | 'error' | 'idle'
type ActivityFilter = 'all' | 'content'
type DetailLoadState = 'idle' | 'loading' | 'ready' | 'error'

function activityCardClass(type: CalendarActivityType): string {
  if (type === 'content') {
    return 'wc-activity-card wc-activity-card--content'
  }
  if (type === 'focus') {
    return 'wc-activity-card wc-activity-card--focus'
  }
  return 'wc-activity-card wc-activity-card--promotion'
}

function activityIconSrc(type: CalendarActivityType): string {
  if (type === 'content') {
    return '/assets/week-calendar/icon-e-learning.svg'
  }
  if (type === 'focus') {
    return '/assets/week-calendar/icon-document.svg'
  }
  return '/assets/week-calendar/icon-promotion-envelope.svg'
}

function isPastDay(day: Date, now = new Date()): boolean {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate())
  return dayStart < todayStart
}

function isMultiDayActivity(activity: CalendarActivity): boolean {
  const start = parseIsoDateOnly(activity.start_date)
  const end = activityEndDate(activity.start_date, activity.end_date)
  return end.getTime() > start.getTime()
}

export function AnnualCalendar() {
  const [displayYear, setDisplayYear] = useState(() => getDefaultDisplayYear(isDesignPreview()))
  const [historicalView, setHistoricalView] = useState(isDesignPreview())
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all')
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activities, setActivities] = useState<CalendarActivity[]>([])
  const [observances, setObservances] = useState<{ id: string; name: string; date: string }[]>(
    [],
  )
  const [overlays, setOverlays] = useState<
    { id: string; label: string; color: string; start_date: string; end_date: string }[]
  >([])
  const [profile, setProfile] = useState<ProfileResponse | null>(null)

  const [overlayOpen, setOverlayOpen] = useState(false)
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [detailLoadState, setDetailLoadState] = useState<DetailLoadState>('idle')
  const [detailError, setDetailError] = useState<string | null>(null)
  const [activityDetail, setActivityDetail] = useState<CalendarActivityDetailResponse | null>(
    null,
  )
  const [overlayReturnFocus, setOverlayReturnFocus] = useState<HTMLElement | null>(null)

  const listGeneration = useRef(0)
  const detailGeneration = useRef(0)
  const previewOpened = useRef(false)

  const { start: yearStart, end: yearEnd } = useMemo(
    () => yearDateRange(displayYear),
    [displayYear],
  )

  const loadCalendar = useCallback(async () => {
    const generation = ++listGeneration.current
    setLoadState('loading')
    setLoadError(null)

    try {
      const activitiesQuery = {
        start: yearStart,
        end: yearEnd,
        ...(activityFilter === 'content' ? { activity_type: 'content' as const } : {}),
      }

      const [activitiesResponse, annotationsResponse] = await Promise.all([
        fetchCalendarActivities(activitiesQuery),
        fetchCalendarAnnotations({ start_date: yearStart, end_date: yearEnd }),
      ])

      if (generation !== listGeneration.current) {
        return
      }

      setActivities(activitiesResponse.results)
      setObservances(annotationsResponse.observances)
      setOverlays(annotationsResponse.overlays)
      setLoadState('ready')
    } catch (error: unknown) {
      if (generation !== listGeneration.current) {
        return
      }
      if (error instanceof ApiError && error.status === 401) {
        setActivities([])
        setObservances([])
        setOverlays([])
        setLoadState('idle')
        return
      }
      setActivities([])
      setObservances([])
      setOverlays([])
      setLoadError(humanizeApiErrorMessage(error instanceof ApiError ? error.message : 'Failed.'))
      setLoadState('error')
    }
  }, [activityFilter, yearEnd, yearStart])

  const openActivity = useCallback(async (activityId: string, returnFocus?: HTMLElement | null) => {
    setOverlayReturnFocus(returnFocus ?? null)
    const generation = ++detailGeneration.current
    setSelectedActivityId(activityId)
    setOverlayOpen(true)
    setDetailLoadState('loading')
    setDetailError(null)
    setActivityDetail(null)

    try {
      const detail = await fetchCalendarActivityDetail(activityId)
      if (generation !== detailGeneration.current) {
        return
      }
      setActivityDetail(detail)
      setDetailLoadState('ready')
    } catch (error: unknown) {
      if (generation !== detailGeneration.current) {
        return
      }
      if (error instanceof ApiError && error.status === 401) {
        setOverlayOpen(false)
        setDetailLoadState('idle')
        return
      }
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Activity detail retrieval failed.'
      setDetailError(humanizeApiErrorMessage(message))
      setDetailLoadState('error')
    }
  }, [])

  const closeOverlay = useCallback(() => {
    detailGeneration.current += 1
    setOverlayOpen(false)
    setSelectedActivityId(null)
    setDetailLoadState('idle')
    setDetailError(null)
    setActivityDetail(null)
    setOverlayReturnFocus(null)
  }, [])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  useEffect(() => {
    const generationAtMount = listGeneration.current
    void fetchMyProfile()
      .then((loaded) => {
        if (generationAtMount === listGeneration.current) {
          setProfile(loaded)
        }
      })
      .catch(() => {
        /* optional */
      })

    return registerSessionInvalidatedListener(() => {
      listGeneration.current += 1
      detailGeneration.current += 1
      setActivities([])
      setObservances([])
      setOverlays([])
      setLoadState('idle')
      closeOverlay()
    })
  }, [closeOverlay])

  useEffect(() => {
    if (!isDesignPreview() || previewOpened.current || loadState !== 'ready') {
      return
    }
    previewOpened.current = true
    const septemberMarker = document.getElementById('ac-month-september')
    septemberMarker?.scrollIntoView({ block: 'start' })
    void openActivity(PREVIEW_ANNUAL_OVERLAY_ACTIVITY_ID)
  }, [loadState, openActivity])

  const spanActivities = useMemo(
    () => activities.filter(isMultiDayActivity),
    [activities],
  )

  const primaryOverlay = useMemo(
    () => overlays.find((overlay) => overlay.label === 'World Cup'),
    [overlays],
  )
  const stackedOverlays = useMemo(
    () => overlays.filter((overlay) => overlay.label !== 'World Cup'),
    [overlays],
  )

  const months = useMemo(() => Array.from({ length: 12 }, (_, index) => index), [])

  return (
    <div className="week-calendar-page annual-calendar-page">
      <WeekCalendarHeader
        avatarUrl={profile?.avatar_url}
        historicalView={historicalView}
        onHistoricalViewChange={setHistoricalView}
      />

      <div className="wc-toolbar" aria-label="Calendar navigation and filters">
        <div className="wc-toolbar__inner">
          <div className="wc-toolbar__nav">
            <button
              type="button"
              className="wc-toolbar__arrow"
              aria-label="Previous year"
              onClick={() => setDisplayYear((year) => year - 1)}
            >
              <img
                src="/assets/week-calendar/icon-angle-left.svg"
                alt=""
                width={24}
                height={24}
                aria-hidden
              />
            </button>
            <p className="wc-toolbar__month" aria-live="polite">
              {formatAnnualYearLabel(displayYear)}
            </p>
            <button
              type="button"
              className="wc-toolbar__arrow"
              aria-label="Next year"
              onClick={() => setDisplayYear((year) => year + 1)}
            >
              <img
                src="/assets/week-calendar/icon-angle-right.svg"
                alt=""
                width={24}
                height={24}
                aria-hidden
              />
            </button>
          </div>
          <AnnualFilters
            activityFilter={activityFilter}
            onContent={() => setActivityFilter('content')}
            onClear={() => setActivityFilter('all')}
          />
        </div>
      </div>

      <main className="wc-main" aria-labelledby="ac-calendar-heading">
        <div className="wc-main__inner">
          <h1 id="ac-calendar-heading" className="wc-sr-only">
            Annual calendar
          </h1>

          {loadState === 'loading' ? (
            <p className="wc-status" aria-live="polite">
              Loading calendar…
            </p>
          ) : null}

          {loadState === 'error' && loadError ? (
            <p className="wc-status wc-status--error" role="alert">
              {loadError}
            </p>
          ) : null}

          {loadState === 'ready' && activities.length === 0 ? (
            <p className="wc-status" aria-live="polite">
              No scheduled activities for this year.
            </p>
          ) : null}

          {loadState === 'loading' || loadState === 'ready' ? (
            <div className="wc-grid-wrap">
              <aside className="wc-overlays" aria-label="Campaign overlays">
                <div className="wc-overlay-columns">
                  {primaryOverlay ? (
                    <div className="wc-overlay-column">
                      <OverlayStrip overlay={primaryOverlay} variant="primary" />
                    </div>
                  ) : null}
                  {stackedOverlays.length > 0 ? (
                    <div className="wc-overlay-column wc-overlay-column--stacked">
                      {stackedOverlays.map((overlay) => (
                        <OverlayStrip key={overlay.id} overlay={overlay} variant="stacked" />
                      ))}
                    </div>
                  ) : null}
                </div>
              </aside>

              <div className="ac-annual-scroll">
                <div className="wc-grid ac-annual-grid">
                  <div className="wc-grid__head" role="row">
                    {WEEKDAY_LABELS.map((label) => (
                      <div key={label} className="wc-grid__head-cell" role="columnheader">
                        {label}
                      </div>
                    ))}
                  </div>
                  <div className="wc-grid__body">
                    {months.map((monthIndex) => (
                      <MonthWeeks
                        key={monthIndex}
                        year={displayYear}
                        monthIndex={monthIndex}
                        activities={activities}
                        spanActivities={spanActivities}
                        observances={observances}
                        historicalView={historicalView}
                        selectedActivityId={selectedActivityId}
                        onSelectActivity={(id, trigger) => void openActivity(id, trigger)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      <ActivityDetailOverlay
        open={overlayOpen}
        onClose={closeOverlay}
        loadState={
          detailLoadState === 'idle' ? 'loading' : detailLoadState
        }
        errorMessage={detailError}
        detail={activityDetail}
        returnFocusTo={overlayReturnFocus}
      />
    </div>
  )
}

function MonthWeeks({
  year,
  monthIndex,
  activities,
  spanActivities,
  observances,
  historicalView,
  selectedActivityId,
  onSelectActivity,
}: {
  year: number
  monthIndex: number
  activities: CalendarActivity[]
  spanActivities: CalendarActivity[]
  observances: { id: string; name: string; date: string }[]
  historicalView: boolean
  selectedActivityId: string | null
  onSelectActivity: (id: string, trigger: HTMLElement | null) => void
}) {
  const weeks = buildMonthWeeks(year, monthIndex)
  const isSeptember = monthIndex === 8

  return (
    <div className="ac-month-block">
      {monthIndex > 0 ? (
        <div
          className="ac-month-divider"
          id={isSeptember ? 'ac-month-september' : undefined}
        >
          {monthDividerLabel(year, monthIndex)}
        </div>
      ) : null}
      {weeks.map((week, weekIndex) => {
        const weekMonday = startOfWeekMonday(week.days[0])
        const weekSpanLayout = layoutWeekSpanLanes(spanActivities, weekMonday)
        return (
        <div
          key={weekIndex}
          className="wc-week-row"
          style={{
            gridTemplateRows: `repeat(${weekSpanLayout.laneCount}, auto) 1fr`,
          }}
        >
          {weekSpanLayout.spans.map((placed) => {
            const activity = placed.activity
            const start = parseIsoDateOnly(activity.start_date)
            const end = activityEndDate(activity.start_date, activity.end_date)
            return (
              <div
                key={`span-${activity.id}-${weekIndex}-${monthIndex}`}
                className="wc-span-card"
                style={{
                  gridColumn: `${placed.startCol + 1} / ${placed.endCol + 2}`,
                  gridRow: placed.lane + 1,
                  marginTop: placed.lane === 0 ? 36 : 4,
                }}
              >
                <button
                  type="button"
                  className="wc-span-card__inner ac-span-card-button"
                  aria-pressed={selectedActivityId === activity.id}
                  onClick={(event) => onSelectActivity(activity.id, event.currentTarget)}
                >
                  <div className="wc-activity-card__row">
                    <img
                      src={activityIconSrc(activity.activity_type)}
                      alt=""
                      width={14}
                      height={14}
                      aria-hidden
                    />
                    <span className="wc-span-card__title">{activity.title}</span>
                  </div>
                  <div className="wc-span-card__meta">
                    <span>
                      {formatShortMonthDay(start)} - {formatShortMonthDay(end)}
                    </span>
                    <span className="wc-span-card__code">{activity.campaign_code}</span>
                  </div>
                </button>
              </div>
            )
          })}
          {week.days.map((day) => {
            const dayIso = formatIsoDateOnly(day)
            const inMonth = isDayInMonth(day, year, monthIndex)
            const dayActivities = inMonth
              ? activities.filter((activity) =>
                  activityOverlapsDay(activity.start_date, activity.end_date, dayIso),
                )
              : []
            const dayObservances = observances.filter((obs) => obs.date === dayIso)
            const historicalCell = historicalView && isPastDay(day)
            const outsideMonth = !inMonth

            return (
              <article
                key={dayIso}
                className={`wc-day${historicalCell ? ' wc-day--historical' : ''}${
                  outsideMonth ? ' wc-day--outside' : ''
                }${isToday(day) ? ' wc-day--today' : ''}`}
                style={{ gridRow: weekSpanLayout.laneCount + 1 }}
              >
                <div className="wc-day__header">
                  <div className="wc-day__header-left">
                    <span className="wc-day__number">{inMonth ? day.getDate() : ''}</span>
                    {dayObservances.map((obs) => (
                      <span key={obs.id} className="wc-observance">
                        {obs.name}
                      </span>
                    ))}
                  </div>
                  {inMonth ? (
                    <img
                      className="wc-day__instagram"
                      src="/assets/week-calendar/icon-instagram.svg"
                      alt=""
                      width={16}
                      height={16}
                      aria-hidden
                    />
                  ) : null}
                </div>
                <div className="wc-day__activities">
                  {dayActivities.map((activity) => (
                    <button
                      key={`${activity.id}-${dayIso}`}
                      type="button"
                      className="ac-activity-button"
                      aria-pressed={selectedActivityId === activity.id}
                      onClick={(event) => onSelectActivity(activity.id, event.currentTarget)}
                    >
                      <div className={activityCardClass(activity.activity_type)}>
                        <div className="wc-activity-card__row">
                          <img
                            src={activityIconSrc(activity.activity_type)}
                            alt=""
                            width={14}
                            height={14}
                            aria-hidden
                          />
                          <span className="wc-activity-card__title">{activity.title}</span>
                          <img
                            src="/assets/week-calendar/icon-grip-dots.svg"
                            alt=""
                            width={14}
                            height={14}
                            aria-hidden
                          />
                        </div>
                        <div className="wc-activity-card__code-wrap">
                          <span className="wc-activity-card__code">{activity.campaign_code}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </article>
            )
          })}
        </div>
        )
      })}
    </div>
  )
}

function AnnualFilters({
  activityFilter,
  onContent,
  onClear,
}: {
  activityFilter: ActivityFilter
  onContent: () => void
  onClear: () => void
}) {
  const contentActive = activityFilter === 'content'
  return (
    <div className="wc-toolbar__filters">
      <button type="button" className="wc-filter-btn">
        <img
          src="/assets/week-calendar/icon-megaphone.svg"
          alt=""
          width={14}
          height={14}
          aria-hidden
        />
        Promotions
      </button>
      <button
        type="button"
        className={`wc-filter-btn${contentActive ? ' wc-filter-btn--content-active' : ''}`}
        aria-pressed={contentActive}
        onClick={onContent}
      >
        <img
          src="/assets/week-calendar/icon-document.svg"
          alt=""
          width={14}
          height={14}
          aria-hidden
        />
        Content
      </button>
      <button type="button" className="wc-filter-btn wc-filter-btn--focuses">
        <img
          src="/assets/week-calendar/icon-target.svg"
          alt=""
          width={14}
          height={14}
          aria-hidden
        />
        Focuses
      </button>
      <span className="wc-toolbar__divider" aria-hidden />
      <button type="button" className="wc-filter-btn wc-filter-btn--filters">
        <img
          src="/assets/week-calendar/icon-filter.svg"
          alt=""
          width={14}
          height={14}
          aria-hidden
        />
        Filters
      </button>
      <button
        type="button"
        className="wc-filter-btn wc-filter-btn--clear"
        onClick={onClear}
        disabled={!contentActive}
      >
        <img
          src="/assets/week-calendar/icon-cross-small.svg"
          alt=""
          width={14}
          height={14}
          aria-hidden
        />
        Clear
      </button>
      <button type="button" className="wc-filter-btn wc-filter-btn--edit" aria-label="Edit">
        <img
          src="/assets/week-calendar/icon-memo-pencil.svg"
          alt=""
          width={20}
          height={20}
          aria-hidden
        />
      </button>
    </div>
  )
}

function OverlayStrip({
  overlay,
  variant,
}: {
  overlay: {
    id: string
    label: string
    color: string
    start_date: string
    end_date: string
  }
  variant: 'primary' | 'stacked'
}) {
  return (
    <div
      className={`wc-overlay wc-overlay--${variant}`}
      style={{ backgroundColor: overlay.color }}
      aria-label={overlay.label}
    >
      <span className="wc-overlay__grip" aria-hidden>
        <span />
        <span />
        <span />
      </span>
      <div className="wc-overlay__text">
        <span className="wc-overlay__range">
          {formatOverlayRange(overlay.start_date, overlay.end_date)}
        </span>
        <span className="wc-overlay__label">{overlay.label}</span>
      </div>
    </div>
  )
}