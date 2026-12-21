import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, registerSessionInvalidatedListener } from '../api/client'
import { fetchCalendarActivities, fetchCalendarAnnotations } from '../api/calendar'
import { fetchMyProfile } from '../api/profile'
import type { CalendarActivity, CalendarActivityType, ProfileResponse } from '../api/types'
import { WeekCalendarHeader } from '../components/marketing/WeekCalendarHeader'
import { isDesignPreview } from '../config/env'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  activityEndDate,
  activityOverlapsDay,
  addDays,
  buildWeekDays,
  formatIsoDateOnly,
  formatMonthYearLabel,
  formatOverlayRange,
  formatShortMonthDay,
  parseIsoDateOnly,
  getDefaultWeekMonday,
  isToday,
  startOfWeekMonday,
} from '../utils/weekCalendarDates'
import { layoutWeekSpanLanes } from '../utils/calendarSpanLanes'
import '../styles/my-profile.css'
import '../styles/week-calendar.css'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

type LoadState = 'loading' | 'ready' | 'error' | 'idle'

type ActivityFilter = 'all' | 'content'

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

function isMultiDayActivity(activity: CalendarActivity): boolean {
  const start = parseIsoDateOnly(activity.start_date)
  const end = activityEndDate(activity.start_date, activity.end_date)
  return end.getTime() > start.getTime()
}

export function WeekCalendar() {
  const [weekMonday, setWeekMonday] = useState(() => getDefaultWeekMonday(isDesignPreview()))
  const [historicalView, setHistoricalView] = useState(false)
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all')
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activities, setActivities] = useState<CalendarActivity[]>([])
  const [activityCount, setActivityCount] = useState<number | null>(null)
  const [observances, setObservances] = useState<{ id: string; name: string; date: string }[]>(
    [],
  )
  const [overlays, setOverlays] = useState<
    { id: string; label: string; color: string; start_date: string; end_date: string }[]
  >([])
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const requestGeneration = useRef(0)

  const weekDays = useMemo(() => buildWeekDays(weekMonday), [weekMonday])
  const weekStartIso = formatIsoDateOnly(weekDays[0])
  const weekEndIso = formatIsoDateOnly(weekDays[6])
  const monthLabel = formatMonthYearLabel(weekDays[3])

  const loadCalendar = useCallback(async () => {
    const generation = ++requestGeneration.current
    setLoadState('loading')
    setLoadError(null)

    try {
      const activitiesQuery = {
        start: weekStartIso,
        end: weekEndIso,
        ...(activityFilter === 'content' ? { activity_type: 'content' as const } : {}),
      }

      const [activitiesResponse, annotationsResponse] = await Promise.all([
        fetchCalendarActivities(activitiesQuery),
        fetchCalendarAnnotations({ start_date: weekStartIso, end_date: weekEndIso }),
      ])

      if (generation !== requestGeneration.current) {
        return
      }

      setActivities(activitiesResponse.results)
      setActivityCount(activitiesResponse.count)
      setObservances(annotationsResponse.observances)
      setOverlays(annotationsResponse.overlays)
      setLoadState('ready')
    } catch (error: unknown) {
      if (generation !== requestGeneration.current) {
        return
      }
      if (error instanceof ApiError && error.status === 401) {
        setActivities([])
        setObservances([])
        setOverlays([])
        setActivityCount(null)
        setLoadState('idle')
        return
      }
      setActivities([])
      setObservances([])
      setOverlays([])
      setActivityCount(null)
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'An unexpected error occurred.'
      setLoadError(humanizeApiErrorMessage(message))
      setLoadState('error')
    }
  }, [activityFilter, weekEndIso, weekStartIso])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  useEffect(() => {
    const generationAtMount = requestGeneration.current
    void fetchMyProfile()
      .then((loaded) => {
        if (generationAtMount === requestGeneration.current) {
          setProfile(loaded)
        }
      })
      .catch(() => {
        /* avatar optional */
      })

    return registerSessionInvalidatedListener(() => {
      requestGeneration.current += 1
      setActivities([])
      setObservances([])
      setOverlays([])
      setActivityCount(null)
      setLoadState('idle')
    })
  }, [])

  const spanActivities = useMemo(
    () => activities.filter(isMultiDayActivity),
    [activities],
  )

  const weekSpanLayout = useMemo(
    () => layoutWeekSpanLanes(spanActivities, weekMonday),
    [spanActivities, weekMonday],
  )

  const primaryOverlay = useMemo(
    () => overlays.find((overlay) => overlay.label === 'World Cup'),
    [overlays],
  )

  const stackedOverlays = useMemo(
    () => overlays.filter((overlay) => overlay.label !== 'World Cup'),
    [overlays],
  )

  const goToPreviousWeek = () => {
    setWeekMonday((current) => addDays(current, -7))
  }

  const goToNextWeek = () => {
    setWeekMonday((current) => addDays(current, 7))
  }

  const goToToday = () => {
    setWeekMonday(
      isDesignPreview()
        ? getDefaultWeekMonday(true)
        : startOfWeekMonday(new Date()),
    )
  }

  const applyContentFilter = () => {
    setActivityFilter('content')
  }

  const clearFilter = () => {
    setActivityFilter('all')
  }

  const countLabel =
    loadState === 'ready' && activityCount !== null
      ? `${activityCount} ${activityCount === 1 ? 'activity' : 'activities'}`
      : null

  const accessDenied =
    loadState === 'error' &&
    loadError !== null &&
    loadError.toLowerCase().includes('permission')

  const showGrid = loadState === 'loading' || loadState === 'ready'

  return (
    <div className="week-calendar-page">
      <WeekCalendarHeader
        avatarUrl={profile?.avatar_url}
        historicalView={historicalView}
        onHistoricalViewChange={setHistoricalView}
      />

      <div className="wc-toolbar" aria-label="Calendar navigation and filters">
        <div className="wc-toolbar__inner">
          <WeekCalendarToolbar
            monthLabel={monthLabel}
            countLabel={countLabel}
            activityFilter={activityFilter}
            onPreviousWeek={goToPreviousWeek}
            onNextWeek={goToNextWeek}
            onToday={goToToday}
            onContentFilter={applyContentFilter}
            onClear={clearFilter}
          />
        </div>
      </div>

      <main className="wc-main" aria-labelledby="wc-calendar-heading">
        <div className="wc-main__inner">
        <h1 id="wc-calendar-heading" className="wc-sr-only">
          Week calendar
        </h1>

        {loadState === 'loading' ? (
          <p className="wc-status" aria-live="polite">
            Loading calendar…
          </p>
        ) : null}

        {loadState === 'error' && loadError ? (
          <div className="wc-status wc-status--error" role="alert">
            {accessDenied ? (
              <>
                <h2>Access restricted</h2>
                <p>{loadError}</p>
              </>
            ) : (
              <p>{loadError}</p>
            )}
          </div>
        ) : null}

        {loadState === 'ready' && activities.length === 0 ? (
          <p className="wc-status" aria-live="polite">
            No scheduled activities for this week.
          </p>
        ) : null}

        {showGrid ? (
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

            <div className="wc-grid">
              <div className="wc-grid__head" role="row">
                {WEEKDAY_LABELS.map((label) => (
                  <div key={label} className="wc-grid__head-cell" role="columnheader">
                    {label}
                  </div>
                ))}
              </div>

              <div className="wc-grid__body">
                <div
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
                        key={`span-${activity.id}`}
                        className="wc-span-card"
                        style={{
                          gridColumn: `${placed.startCol + 1} / ${placed.endCol + 2}`,
                          gridRow: placed.lane + 1,
                          marginTop: placed.lane === 0 ? 36 : 4,
                        }}
                      >
                        <div className="wc-span-card__inner">
                          <div className="wc-activity-card__row">
                            <img
                              src="/assets/week-calendar/icon-e-learning.svg"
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
                        </div>
                      </div>
                    )
                  })}

                  {weekDays.map((day, index) => {
                    const dayIso = formatIsoDateOnly(day)
                    const dayActivities = activities.filter((activity) =>
                      activityOverlapsDay(activity.start_date, activity.end_date, dayIso),
                    )
                    const dayObservances = observances.filter((obs) => obs.date === dayIso)
                    const cellHistorical = historicalView
                    const cellIsToday = isToday(day)

                    return (
                      <article
                        key={dayIso}
                        className={`wc-day${cellHistorical ? ' wc-day--historical' : ''}${
                          cellIsToday ? ' wc-day--today' : ''
                        }${index === 0 ? ' wc-day--mon' : ''}`}
                        style={{ gridRow: weekSpanLayout.laneCount + 1 }}
                        aria-label={day.toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                        })}
                      >
                        <div className="wc-day__header">
                          <div className="wc-day__header-left">
                            <span className="wc-day__number">{day.getDate()}</span>
                            {dayObservances.map((obs) => (
                              <span key={obs.id} className="wc-observance">
                                {obs.name}
                              </span>
                            ))}
                          </div>
                          <img
                            className="wc-day__instagram"
                            src="/assets/week-calendar/icon-instagram.svg"
                            alt=""
                            width={16}
                            height={16}
                            aria-hidden
                          />
                        </div>
                        <div className="wc-day__activities">
                          {dayActivities.map((activity) => (
                            <ActivityCard
                              key={`${activity.id}-${dayIso}`}
                              activity={activity}
                            />
                          ))}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : null}
        </div>
      </main>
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

function ActivityCard({ activity }: { activity: CalendarActivity }) {
  return (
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
        <button type="button" className="wc-activity-card__menu" aria-label="Activity options">
          <img
            src="/assets/week-calendar/icon-grip-dots.svg"
            alt=""
            width={14}
            height={14}
            aria-hidden
          />
        </button>
      </div>
      <div className="wc-activity-card__code-wrap">
        <span className="wc-activity-card__code">{activity.campaign_code}</span>
      </div>
    </div>
  )
}

function WeekCalendarToolbar({
  monthLabel,
  countLabel,
  activityFilter,
  onPreviousWeek,
  onNextWeek,
  onToday,
  onContentFilter,
  onClear,
}: {
  monthLabel: string
  countLabel: string | null
  activityFilter: ActivityFilter
  onPreviousWeek: () => void
  onNextWeek: () => void
  onToday: () => void
  onContentFilter: () => void
  onClear: () => void
}) {
  const contentActive = activityFilter === 'content'
  return (
    <>
      <div className="wc-toolbar__nav">
        <button
          type="button"
          className="wc-toolbar__arrow"
          aria-label="Previous week"
          onClick={onPreviousWeek}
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
          {monthLabel}
        </p>
        <button
          type="button"
          className="wc-toolbar__arrow"
          aria-label="Next week"
          onClick={onNextWeek}
        >
          <img
            src="/assets/week-calendar/icon-angle-right.svg"
            alt=""
            width={24}
            height={24}
            aria-hidden
          />
        </button>
        <button type="button" className="wc-toolbar__today" onClick={onToday}>
          Today
        </button>
        {countLabel ? (
          <span className="wc-toolbar__count" aria-live="polite">
            {countLabel}
          </span>
        ) : (
          <span className="wc-toolbar__count wc-toolbar__count--placeholder" aria-hidden />
        )}
      </div>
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
          onClick={onContentFilter}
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
    </>
  )
}