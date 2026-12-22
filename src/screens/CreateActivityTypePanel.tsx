import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ApiError } from '../api/client'
import { createActivityType } from '../api/activityTypes'
import { fetchAllActiveCategories } from '../api/categories'
import type { CategoryRow } from '../api/types'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { humanizeApiErrorMessage } from '../utils/apiErrorMessages'
import {
  ACTIVITY_TYPE_ICONS,
  SUGGESTED_COLORS,
  activityTypeFormSchema,
  activityTypeIconSrc,
  type ActivityTypeFormValues,
} from '../utils/activityTypeValidation'
import {
  hexToHsv,
  hsvToHex,
  hueToHex,
  isValidHexColor,
  normalizeHexColor,
} from '../utils/color'

function firstFieldMessage(error: ApiError, field: string): string | undefined {
  return error.fieldErrors?.[field]?.[0]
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

type CreateActivityTypePanelProps = {
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}

export function CreateActivityTypePanel({ onClose, onSaved }: CreateActivityTypePanelProps) {
  const titleId = useId()
  const discardTitleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const discardRef = useRef<HTMLDivElement>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [categoriesError, setCategoriesError] = useState<string | null>(null)
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useAppForm(activityTypeFormSchema, {
    defaultValues: {
      name: '',
      description: '',
      icon: ACTIVITY_TYPE_ICONS[0].id,
      category_id: 0,
      color: '#A01028',
      status: true,
    },
    mode: 'onSubmit',
  })

  const iconValue = watch('icon')
  const colorValue = watch('color')
  const categoryValue = watch('category_id')
  const selectedCategory = categories.find((row) => row.id === categoryValue)

  const requestClose = () => {
    if (confirmDiscard) {
      setConfirmDiscard(false)
      return
    }
    if (isDirty) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }

  const requestCloseRef = useRef(requestClose)
  requestCloseRef.current = requestClose

  useEffect(() => {
    const dialog = dialogRef.current
    const focusRoot = confirmDiscard ? discardRef.current : dialog
    const preferred = confirmDiscard
      ? discardRef.current?.querySelector<HTMLElement>('button')
      : dialog
    const focusable =
      preferred ??
      focusRoot?.querySelector<HTMLElement>(
        'input, button, select, textarea, [href], [tabindex]:not([tabindex="-1"])',
      )
    focusable?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        requestCloseRef.current()
        return
      }
      if (event.key !== 'Tab') {
        return
      }
      const trapRoot = confirmDiscard ? discardRef.current : dialog
      if (!trapRoot) {
        return
      }
      const elements = [
        ...trapRoot.querySelectorAll<HTMLElement>(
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
  }, [confirmDiscard])

  useEffect(() => {
    const controller = new AbortController()
    void fetchAllActiveCategories(controller.signal)
      .then((rows) => {
        const unique = [...new Map(rows.map((row) => [row.id, row])).values()]
        setCategories(unique)
        setCategoriesLoading(false)
        const first = unique[0]
        if (first) {
          setValue('category_id', first.id, { shouldValidate: false })
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setCategoriesLoading(false)
        setCategoriesError(
          error instanceof ApiError ? error.message : 'Unable to load categories.',
        )
      })
    return () => controller.abort()
  }, [setValue])

  const onSubmit = async (values: ActivityTypeFormValues) => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      await createActivityType({
        name: values.name,
        description: values.description,
        icon: values.icon,
        color: normalizeHexColor(values.color),
        category_id: values.category_id,
      })
      await onSaved(`${values.name} was added.`)
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        applyServerFieldErrors(error, setError, setSubmitError)
      } else {
        setSubmitError('Unable to create activity type.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mat-dialog-backdrop" role="presentation" onMouseDown={requestClose}>
      <div
        ref={dialogRef}
        className="mat-dialog mat-dialog--create"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mat-dialog__header">
          <div className="mat-dialog__title-group">
            <img
              src="/assets/manage-activity-types/icon-pen-field.svg"
              alt=""
              width={24}
              height={24}
              aria-hidden
            />
            <h2 id={titleId}>Create Activity Type</h2>
          </div>
          <button
            type="button"
            className="mat-dialog__close"
            aria-label="Close"
            onClick={requestClose}
          >
            <img
              src="/assets/manage-activity-types/icon-close.svg"
              alt=""
              width={24}
              height={24}
              aria-hidden
            />
          </button>
        </div>
        <form className="mat-dialog__form" noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="mat-dialog__fields">
            <div className="mat-dialog__field">
              <label htmlFor="activity-title">Title</label>
              <input
                id="activity-title"
                type="text"
                placeholder="e.g., Q4 Product Launch Campaign"
                autoComplete="off"
                aria-invalid={errors.name ? true : undefined}
                {...register('name')}
              />
              <FieldError message={errors.name?.message} />
            </div>
            <div className="mat-dialog__row">
              <div className="mat-dialog__field">
                <label htmlFor="activity-icon">Icon</label>
                <div className="mat-icon-select">
                  <span className="mat-icon-select__value">
                    <span>Selected icon:</span>
                    <img src={activityTypeIconSrc(iconValue)} alt="" width={16} height={16} />
                  </span>
                  <img
                    className="mat-select__chevron"
                    src="/assets/manage-activity-types/icon-chevron-down.svg"
                    alt=""
                    width={24}
                    height={24}
                    aria-hidden
                  />
                  <select
                    id="activity-icon"
                    aria-invalid={errors.icon ? true : undefined}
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
                </div>
                <FieldError message={errors.icon?.message} />
              </div>
              <div className="mat-dialog__field">
                <label htmlFor="activity-category">Category</label>
                <div className="mat-icon-select">
                  <span className="mat-icon-select__value">
                    {selectedCategory?.name ?? (categoriesLoading ? 'Loading…' : 'Select a category')}
                  </span>
                  <img
                    className="mat-select__chevron"
                    src="/assets/manage-activity-types/icon-chevron-down.svg"
                    alt=""
                    width={24}
                    height={24}
                    aria-hidden
                  />
                  <select
                    id="activity-category"
                    aria-invalid={errors.category_id ? true : undefined}
                    value={categoryValue || ''}
                    disabled={categoriesLoading || Boolean(categoriesError)}
                    onChange={(event) =>
                      setValue('category_id', Number(event.target.value), {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  >
                    {categories.length === 0 ? (
                      <option value="">Select a category</option>
                    ) : null}
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                <FieldError message={errors.category_id?.message ?? categoriesError ?? undefined} />
              </div>
            </div>
            <div className="mat-dialog__field">
              <label htmlFor="activity-description">Description</label>
              <textarea
                id="activity-description"
                placeholder="Describe key objectives, milestones and channels..."
                aria-invalid={errors.description ? true : undefined}
                {...register('description')}
              />
              <FieldError message={errors.description?.message} />
            </div>
            <ColorPicker
              value={colorValue}
              onChange={(hex) => setValue('color', hex, { shouldValidate: true, shouldDirty: true })}
              error={errors.color?.message}
            />
          </div>
          {submitError ? (
            <p className="mat-dialog__alert" role="alert">
              {submitError}
            </p>
          ) : null}
          <div className="mat-dialog__actions">
            <button type="button" className="mat-dialog__btn" onClick={requestClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="mat-dialog__btn mat-dialog__btn--primary"
              disabled={submitting || categoriesLoading}
            >
              {submitting ? 'Saving…' : 'Create Activity Type'}
            </button>
          </div>
        </form>

        {confirmDiscard ? (
          <div className="mat-discard" ref={discardRef} role="alertdialog" aria-labelledby={discardTitleId}>
            <h3 id={discardTitleId}>Discard unsaved changes?</h3>
            <p>Close the panel without creating an activity type?</p>
            <div className="mat-discard__actions">
              <button type="button" className="mat-dialog__btn" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </button>
              <button type="button" className="mat-dialog__btn mat-dialog__btn--danger" onClick={onClose}>
                Discard
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ColorPicker({
  value,
  onChange,
  error,
}: {
  value: string
  onChange: (hex: string) => void
  error?: string
}) {
  const hsv = isValidHexColor(value) ? hexToHsv(value) : hexToHsv('#A01028')
  const hueColor = hueToHex(hsv.h)
  const [hexDraft, setHexDraft] = useState(isValidHexColor(value) ? normalizeHexColor(value) : value)
  const paneRef = useRef<HTMLDivElement>(null)
  const hueRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isValidHexColor(value)) {
      setHexDraft(normalizeHexColor(value))
    }
  }, [value])

  const applyHsv = (next: { h: number; s: number; v: number }) => {
    onChange(hsvToHex(next))
  }

  const updateFromPane = (clientX: number, clientY: number) => {
    const pane = paneRef.current
    if (!pane) {
      return
    }
    const rect = pane.getBoundingClientRect()
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const v = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height))
    applyHsv({ h: hsv.h, s, v })
  }

  const updateFromHue = (clientX: number) => {
    const hue = hueRef.current
    if (!hue) {
      return
    }
    const rect = hue.getBoundingClientRect()
    const h = Math.min(359.99, Math.max(0, ((clientX - rect.left) / rect.width) * 360))
    applyHsv({ h, s: hsv.s, v: hsv.v })
  }

  const onPanePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    updateFromPane(event.clientX, event.clientY)
  }

  const onHuePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    updateFromHue(event.clientX)
  }

  return (
    <div className="mat-dialog__field">
      <span className="mat-dialog__field-label" id="activity-color-label">
        Color code
      </span>
      <div className="mat-color-picker" aria-labelledby="activity-color-label">
        <div className="mat-color-picker__controls">
          <div
            ref={paneRef}
            className="mat-sv"
            role="slider"
            aria-label="Color saturation and brightness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.s * 100)}
            tabIndex={0}
            style={{
              background: `linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, #000 100%), linear-gradient(90deg, #fff 0%, ${hueColor} 100%)`,
            }}
            onPointerDown={onPanePointerDown}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                updateFromPane(event.clientX, event.clientY)
              }
            }}
          >
            <span
              className="mat-sv__ring"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
            />
          </div>
          <div
            ref={hueRef}
            className="mat-hue"
            role="slider"
            aria-label="Hue"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            tabIndex={0}
            onPointerDown={onHuePointerDown}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                updateFromHue(event.clientX)
              }
            }}
          >
            <span
              className="mat-hue__handle"
              style={{
                left: `${(hsv.h / 360) * 100}%`,
                background: isValidHexColor(value) ? normalizeHexColor(value) : hueColor,
              }}
            />
          </div>
        </div>
        <div className="mat-color-picker__swatches">
          <div className="mat-preview-row">
            <span className="mat-preview-swatch" style={{ background: value }} aria-hidden />
            <input
              className="mat-hex-input"
              aria-label="Color hex code"
              value={hexDraft}
              onChange={(event) => {
                const next = event.target.value
                setHexDraft(next)
                onChange(isValidHexColor(next) ? normalizeHexColor(next) : next)
              }}
            />
          </div>
          <div className="mat-suggested">
            <p className="mat-suggested__label">Suggested colors</p>
            <div className="mat-swatches">
              <div className="mat-swatches__row">
                {SUGGESTED_COLORS.slice(0, 7).map((swatch) => {
                  const selected = normalizeHexColor(value) === swatch
                  return (
                    <button
                      key={swatch}
                      type="button"
                      className={`mat-swatch ${selected ? 'mat-swatch--active' : ''}`}
                      style={{ color: swatch }}
                      aria-label={`Select color ${swatch}`}
                      aria-pressed={selected}
                      onClick={() => onChange(swatch)}
                    >
                      <span className="mat-swatch__dot" style={{ background: swatch }} />
                    </button>
                  )
                })}
              </div>
              <div className="mat-swatches__row">
                {SUGGESTED_COLORS.slice(7).map((swatch) => {
                  const selected = normalizeHexColor(value) === swatch
                  return (
                    <button
                      key={swatch}
                      type="button"
                      className={`mat-swatch ${selected ? 'mat-swatch--active' : ''}`}
                      style={{ color: swatch }}
                      aria-label={`Select color ${swatch}`}
                      aria-pressed={selected}
                      onClick={() => onChange(swatch)}
                    >
                      <span className="mat-swatch__dot" style={{ background: swatch }} />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
      <FieldError message={error} />
    </div>
  )
}
