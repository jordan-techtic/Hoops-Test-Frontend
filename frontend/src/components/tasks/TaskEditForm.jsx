import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { getTask, updateTask } from '../../api/tasksApi.js'
import { ApiError } from '../../api/errors.js'
import {
  FormField,
  Select,
  Textarea,
  TextInput,
} from '../forms/FormField.jsx'
import {
  TASK_STATUS_OPTIONS,
  TITLE_MAX_LENGTH,
  validateTaskDescription,
  validateTaskDueDate,
  validateTaskStatus,
  validateTaskTitle,
} from './taskFormValidation.js'

/**
 * @typedef {{
 *   title: string
 *   description: string
 *   status: string
 *   due_date: string
 * }} TaskEditFormValues
 */

/**
 * @param {{
 *   taskId: string
 *   onUpdated?: (task: object) => void
 *   disabled?: boolean
 * }} props
 */
export function TaskEditForm({ taskId, onUpdated, disabled = false }) {
  const [submitError, setSubmitError] = useState(/** @type {string | null} */ (null))
  const [loadError, setLoadError] = useState(/** @type {string | null} */ (null))
  const [isLoadingTask, setIsLoadingTask] = useState(true)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      status: 'todo',
      due_date: '',
    },
  })

  const titleField = register('title', { validate: validateTaskTitle })
  const descriptionField = register('description', { validate: validateTaskDescription })
  const statusField = register('status', { validate: validateTaskStatus })
  const dueDateField = register('due_date', { validate: validateTaskDueDate })

  useEffect(() => {
    let cancelled = false

    async function loadTask() {
      setIsLoadingTask(true)
      setLoadError(null)
      try {
        const task = await getTask(taskId)
        if (cancelled) {
          return
        }
        reset({
          title: task.title,
          description: task.description,
          status: task.status,
          due_date: task.due_date ?? '',
        })
      } catch (err) {
        if (cancelled) {
          return
        }
        if (err instanceof ApiError) {
          setLoadError(err.detail)
          return
        }
        setLoadError('Unable to load this task. Please try again.')
      } finally {
        if (!cancelled) {
          setIsLoadingTask(false)
        }
      }
    }

    loadTask()

    return () => {
      cancelled = true
    }
  }, [taskId, reset])

  const formDisabled = disabled || isSubmitting || isLoadingTask || Boolean(loadError)

  const onSubmit = async (/** @type {TaskEditFormValues} */ values) => {
    setSubmitError(null)
    try {
      const task = await updateTask(taskId, {
        title: values.title.trim(),
        description: values.description.trim(),
        status: values.status,
        due_date: values.due_date,
      })
      onUpdated?.(task)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.detail)
        return
      }
      setSubmitError('Unable to save the task. Please try again.')
    }
  }

  if (isLoadingTask) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        Loading task…
      </div>
    )
  }

  if (loadError) {
    return (
      <p className="form-banner form-banner--error" role="alert">
        {loadError}
      </p>
    )
  }

  return (
    <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormField
        label="Title"
        htmlFor="task-edit-title"
        required
        error={errors.title?.message}
        hint={`${TITLE_MAX_LENGTH} characters maximum.`}
      >
        <TextInput
          id="task-edit-title"
          type="text"
          maxLength={TITLE_MAX_LENGTH}
          autoComplete="off"
          disabled={formDisabled}
          aria-invalid={Boolean(errors.title)}
          {...titleField}
        />
      </FormField>
      <FormField
        label="Description"
        htmlFor="task-edit-description"
        required
        error={errors.description?.message}
      >
        <Textarea
          id="task-edit-description"
          rows={4}
          disabled={formDisabled}
          aria-invalid={Boolean(errors.description)}
          {...descriptionField}
        />
      </FormField>
      <FormField label="Status" htmlFor="task-edit-status" required error={errors.status?.message}>
        <Select
          id="task-edit-status"
          disabled={formDisabled}
          aria-invalid={Boolean(errors.status)}
          {...statusField}
        >
          {TASK_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField
        label="Due date"
        htmlFor="task-edit-due-date"
        required
        error={errors.due_date?.message}
      >
        <TextInput
          id="task-edit-due-date"
          type="date"
          disabled={formDisabled}
          aria-invalid={Boolean(errors.due_date)}
          {...dueDateField}
        />
      </FormField>
      {submitError ? (
        <p className="form-banner form-banner--error" role="alert">
          {submitError}
        </p>
      ) : null}
      <div className="form-actions">
        <button type="submit" className="btn btn--primary" disabled={formDisabled}>
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}