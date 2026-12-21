import { useEffect, useId, useRef } from 'react'
import type { CalendarActivityDetailResponse } from '../../api/types'
import { formatDisplayDate } from '../../utils/annualCalendarDates'
import {
  formatCurrencyAmount,
  formatIntegerCount,
  formatPercentValue,
} from '../../utils/calendarFormat'

type ActivityDetailOverlayProps = {
  open: boolean
  onClose: () => void
  loadState: 'loading' | 'ready' | 'error'
  errorMessage: string | null
  detail: CalendarActivityDetailResponse | null
}

function DetailField({
  label,
  value,
  children,
}: {
  label: string
  value?: string | null
  children?: React.ReactNode
}) {
  const hasValue = value !== undefined && value !== null && value.trim() !== ''
  return (
    <div className="ac-overlay__field">
      <span className="ac-overlay__field-label">{label}</span>
      <div className="ac-overlay__field-value">
        {children ?? (hasValue ? <span>{value}</span> : <span className="ac-overlay__empty">—</span>)}
      </div>
    </div>
  )
}

export function ActivityDetailOverlay({
  open,
  onClose,
  loadState,
  errorMessage,
  detail,
}: ActivityDetailOverlayProps) {
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) {
      return
    }
    closeRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) {
    return null
  }

  const fields = detail?.detail
  const conversion =
    fields?.conversion_metric &&
    formatPercentValue(fields.conversion_metric.value, fields.conversion_metric.unit)
  const revenue =
    fields?.estimated_revenue &&
    formatCurrencyAmount(fields.estimated_revenue.amount, fields.estimated_revenue.currency)

  return (
    <div className="ac-overlay-backdrop" role="presentation" onClick={onClose}>
      <aside
        ref={panelRef}
        className="ac-overlay-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        {loadState === 'loading' ? (
          <p className="ac-overlay__status" aria-live="polite">
            Loading activity details…
          </p>
        ) : null}

        {loadState === 'error' && errorMessage ? (
          <p className="ac-overlay__status ac-overlay__status--error" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {loadState === 'ready' && detail ? (
          <>
            <div className="ac-overlay__head">
              {fields?.event ? (
                <span className="ac-overlay__type-tag">
                  <span className="ac-overlay__type-dot" aria-hidden />
                  {fields.event}
                </span>
              ) : (
                <span />
              )}
              <button
                ref={closeRef}
                type="button"
                className="ac-overlay__close"
                aria-label="Close"
                onClick={onClose}
              >
                <img
                  src="/assets/annual-calendar/icon-close-24.svg"
                  alt=""
                  width={24}
                  height={24}
                  aria-hidden
                />
              </button>
            </div>

            <div className="ac-overlay__intro">
              <h2 id={titleId} className="ac-overlay__title">
                {detail.title}
              </h2>
              {fields?.description ? (
                <p className="ac-overlay__description">{fields.description}</p>
              ) : null}
            </div>

            <hr className="ac-overlay__rule" />

            <div className="ac-overlay__hero">
              {fields?.event_cover_url ? (
                <img
                  className="ac-overlay__cover"
                  src={fields.event_cover_url}
                  alt=""
                  width={194}
                  height={297}
                />
              ) : (
                <div className="ac-overlay__cover ac-overlay__cover--empty" aria-hidden />
              )}

              <div className="ac-overlay__meta">
                <DetailField label="Subject Line" value={fields?.subject_line} />
                <hr className="ac-overlay__rule" />
                <DetailField label="Preview Text" value={fields?.preview_text} />
                <hr className="ac-overlay__rule" />
                <div className="ac-overlay__meta-row">
                  <DetailField label="Integration">
                    {fields?.integration === 'klaviyo' ? (
                      <img
                        src="/assets/annual-calendar/klaviyo-logo.png"
                        alt="Klaviyo"
                        width={65}
                        height={20}
                      />
                    ) : null}
                  </DetailField>
                  <DetailField label="CAMPAIGN CODE">
                    <span className="ac-overlay__inline">
                      <img
                        src="/assets/annual-calendar/icon-tag.svg"
                        alt=""
                        width={20}
                        height={20}
                        aria-hidden
                      />
                      <span>{detail.campaign_code}</span>
                    </span>
                  </DetailField>
                </div>
                <hr className="ac-overlay__rule" />
                <div className="ac-overlay__meta-row">
                  <DetailField label="Send Date">
                    <span className="ac-overlay__inline">
                      <img
                        src="/assets/annual-calendar/icon-calendar.svg"
                        alt=""
                        width={20}
                        height={20}
                        aria-hidden
                      />
                      <span>{formatDisplayDate(detail.start_date)}</span>
                    </span>
                  </DetailField>
                  <DetailField label="End Date">
                    <span className="ac-overlay__inline">
                      <img
                        src="/assets/annual-calendar/icon-calendar.svg"
                        alt=""
                        width={20}
                        height={20}
                        aria-hidden
                      />
                      <span>
                        {detail.end_date
                          ? formatDisplayDate(detail.end_date)
                          : formatDisplayDate(detail.start_date)}
                      </span>
                    </span>
                  </DetailField>
                </div>
              </div>
            </div>

            <section className="ac-overlay__klaviyo" aria-label="Klaviyo Integration Details">
              <h3 className="ac-overlay__klaviyo-title">Klaviyo Integration Details</h3>
              <div className="ac-overlay__klaviyo-rows">
                <KlaviyoRow label="Klaviyo Campaign ID" value={fields?.klaviyo_campaign_id} />
                <KlaviyoRow label="List/Segment" value={fields?.list_segment} />
                <KlaviyoRow label="Template" value={fields?.template} />
                <KlaviyoRow
                  label="Est. Recipients"
                  value={
                    fields?.estimated_recipients != null
                      ? formatIntegerCount(fields.estimated_recipients)
                      : null
                  }
                />
                <div className="ac-overlay__klaviyo-row">
                  <span>Send Type</span>
                  {fields?.send_type ? (
                    <span className="ac-overlay__pill ac-overlay__pill--sending">{fields.send_type}</span>
                  ) : (
                    <span className="ac-overlay__empty">—</span>
                  )}
                </div>
                <KlaviyoRow
                  label="A/B Testing"
                  value={fields?.ab_testing ?? fields?.disabled}
                  mutedValue
                />
              </div>
            </section>

            <section className="ac-overlay__metrics" aria-label="Conversion metric">
              <h3 className="ac-overlay__metrics-title">Conversion metric</h3>
              <div className="ac-overlay__metric-cards">
                <div className="ac-overlay__metric-card">
                  <span className="ac-overlay__metric-label">Open rate</span>
                  {conversion ? (
                    <span className="ac-overlay__metric-value ac-overlay__metric-value--positive">
                      {conversion}
                    </span>
                  ) : (
                    <span className="ac-overlay__empty">—</span>
                  )}
                </div>
                <div className="ac-overlay__metric-card">
                  <span className="ac-overlay__metric-label">Est. Revenue</span>
                  {revenue ? (
                    <span className="ac-overlay__metric-value">{revenue}</span>
                  ) : (
                    <span className="ac-overlay__empty">—</span>
                  )}
                </div>
              </div>
              <button type="button" className="ac-overlay__analytics">
                View Analytics
              </button>
            </section>
          </>
        ) : null}
      </aside>
    </div>
  )
}

function KlaviyoRow({
  label,
  value,
  mutedValue = false,
}: {
  label: string
  value?: string | null
  mutedValue?: boolean
}) {
  return (
    <div className="ac-overlay__klaviyo-row">
      <span>{label}</span>
      {value && value.trim() !== '' ? (
        <span
          className={
            mutedValue ? 'ac-overlay__klaviyo-value--muted' : 'ac-overlay__klaviyo-value'
          }
        >
          {value}
        </span>
      ) : (
        <span className="ac-overlay__empty">—</span>
      )}
    </div>
  )
}