import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { createTask } from '../../api/tasksApi.js'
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
 * }} TaskCreateFormValues
 */

/**
 * @param {{
 *   onCreated?: (task: object) => void
 *   disabled?: boolean
 * }} props
 */
export function TaskCreateForm({ onCreated, disabled = false }) {
  const [submitError, setSubmitError] = useState(/** @type {string | null} */ (null))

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

  const formDisabled = disabled || isSubmitting

  const onSubmit = async (/** @type {TaskCreateFormValues} */ values) => {
    setSubmitError(null)
    try {
      const task = await createTask({
        title: values.title.trim(),
        description: values.description.trim(),
        status: values.status,
        due_date: values.due_date,
      })
      reset({
        title: '',
        description: '',
        status: 'todo',
        due_date: '',
      })
      onCreated?.(task)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.detail)
        return
      }
      setSubmitError('Unable to create the task. Please try again.')
    }
  }

  return (
    <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormField
        label="Title"
        htmlFor="task-title"
        required
        error={errors.title?.message}
        hint={`${TITLE_MAX_LENGTH} characters maximum.`}
      >
        <TextInput
          id="task-title"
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
        htmlFor="task-description"
        required
        error={errors.description?.message}
      >
        <Textarea
          id="task-description"
          rows={4}
          disabled={formDisabled}
          aria-invalid={Boolean(errors.description)}
          {...descriptionField}
        />
      </FormField>
      <FormField label="Status" htmlFor="task-status" required error={errors.status?.message}>
        <Select
          id="task-status"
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
      <FormField label="Due date" htmlFor="task-due-date" required error={errors.due_date?.message}>
        <TextInput
          id="task-due-date"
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
          {isSubmitting ? 'Creating…' : 'Create task'}
        </button>
      </div>
    </form>
  )
}