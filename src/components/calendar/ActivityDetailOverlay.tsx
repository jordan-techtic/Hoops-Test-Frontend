import { useEffect, useId, useRef, type RefObject } from 'react'
import type { CalendarActivityDetailResponse } from '../../api/types'
import {
  formatCurrencyAmount,
  formatDisplayDate,
  formatIntegerCount,
  formatPercentMetric,
} from '../../utils/calendarFormat'

type DetailLoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; data: CalendarActivityDetailResponse }
  | { kind: 'error'; message: string }

type ActivityDetailOverlayProps = {
  open: boolean
  state: DetailLoadState
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}

function activityTypeLabel(type: string): string {
  if (type === 'focus') {
    return 'Event'
  }
  if (type === 'promotion') {
    return 'Promotion'
  }
  if (type === 'content') {
    return 'Content'
  }
  return type
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) {
    return null
  }
  return (
    <div className="ac-overlay__field">
      <p className="ac-overlay__field-label">{label}</p>
      <p className="ac-overlay__field-value">{value}</p>
    </div>
  )
}

export function ActivityDetailOverlay({
  open,
  state,
  onClose,
  returnFocusRef,
}: ActivityDetailOverlayProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) {
        return
      }
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) {
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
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
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKeyDown)
      returnFocusRef?.current?.focus()
    }
  }, [onClose, open, returnFocusRef])

  if (!open) {
    return null
  }

  const data = state.kind === 'ready' ? state.data : null
  const detail = data?.detail

  const conversionValue =
    detail?.conversion_metric?.unit === 'percent' && detail.conversion_metric.value
      ? formatPercentMetric(detail.conversion_metric.value)
      : null
  const revenueValue =
    detail?.estimated_revenue?.amount && detail.estimated_revenue.currency
      ? formatCurrencyAmount(detail.estimated_revenue.amount, detail.estimated_revenue.currency)
      : null
  const recipientsValue =
    detail?.estimated_recipients != null
      ? formatIntegerCount(detail.estimated_recipients)
      : null
  const subscribersValue =
    detail?.active_subscribers != null ? formatIntegerCount(detail.active_subscribers) : null

  return (
    <div className="ac-overlay" role="presentation" onMouseDown={onClose}>
      <aside
        ref={panelRef}
        className="ac-overlay__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="ac-overlay__header">
          {data ? (
            <span className="ac-overlay__type-badge">
              <span className="ac-overlay__type-dot" aria-hidden />
              {activityTypeLabel(data.activity_type)}
            </span>
          ) : (
            <span />
          )}
          <button
            ref={closeRef}
            type="button"
            className="ac-overlay__close"
            aria-label="Close activity details"
            onClick={onClose}
          >
            <img src="/assets/annual-calendar/icon-close.svg" alt="" width={16} height={16} />
          </button>
        </header>

        {state.kind === 'loading' ? (
          <p className="ac-overlay__status" role="status">
            Loading activity details…
          </p>
        ) : null}

        {state.kind === 'error' ? (
          <p className="ac-overlay__status ac-overlay__status--error" role="alert">
            {state.message}
          </p>
        ) : null}

        {state.kind === 'ready' && data && detail ? (
          <div className="ac-overlay__body">
            <div className="ac-overlay__intro">
              <h2 id={titleId} className="ac-overlay__title">
                {data.title}
              </h2>
              {detail.description ? (
                <p className="ac-overlay__description">{detail.description}</p>
              ) : null}
            </div>

            <hr className="ac-overlay__divider" />

            <div className="ac-overlay__cover-row">
              {detail.event_cover_url ? (
                <img
                  className="ac-overlay__cover"
                  src={detail.event_cover_url}
                  alt=""
                  width={194}
                  height={297}
                />
              ) : (
                <div className="ac-overlay__cover ac-overlay__cover--empty" aria-hidden />
              )}
              <div className="ac-overlay__meta-list">
                <DetailField label="Campaign code" value={data.campaign_code} />
                {data.end_date ? (
                  <DetailField label="End date" value={formatDisplayDate(data.end_date)} />
                ) : null}
              </div>
            </div>

            {detail.event || detail.ab_testing || detail.disabled || recipientsValue || subscribersValue ? (
              <IntegrationSection
                detail={detail}
                recipientsValue={recipientsValue}
                subscribersValue={subscribersValue}
              />
            ) : null}

            {conversionValue || revenueValue ? (
              <section className="ac-overlay__metrics" aria-label="Conversion metric">
                <h3 className="ac-overlay__metrics-title">Conversion metric</h3>
                <div className="ac-overlay__metric-cards">
                  {conversionValue ? (
                    <div className="ac-overlay__metric-card">
                      <p className="ac-overlay__metric-label">Open rate</p>
                      <p className="ac-overlay__metric-value ac-overlay__metric-value--positive">
                        {conversionValue}
                      </p>
                    </div>
                  ) : null}
                  {revenueValue ? (
                    <div className="ac-overlay__metric-card">
                      <p className="ac-overlay__metric-label">Est. revenue</p>
                      <p className="ac-overlay__metric-value">{revenueValue}</p>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}
      </aside>
    </div>
  )
}

function IntegrationSection({
  detail,
  recipientsValue,
  subscribersValue,
}: {
  detail: CalendarActivityDetailResponse['detail']
  recipientsValue: string | null
  subscribersValue: string | null
}) {
  return (
    <div className="ac-overlay__integration">
      <DetailField label="Event" value={detail.event} />
      <DetailField label="A/B Testing" value={detail.ab_testing} />
      <DetailField label="Disabled" value={detail.disabled} />
      {subscribersValue ? (
        <IntegrationMetric label="Active subscribers" value={subscribersValue} />
      ) : null}
      {recipientsValue ? (
        <IntegrationMetric label="Est. recipients" value={recipientsValue} />
      ) : null}
    </div>
  )
}

function IntegrationMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="ac-overlay__field">
      <p className="ac-overlay__field-label">{label}</p>
      <p className="ac-overlay__field-value">{value}</p>
    </div>
  )
}