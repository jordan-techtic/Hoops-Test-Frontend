import { useEffect, useId, useState } from 'react'
import { listTasks } from '../../api/tasksApi.js'
import { ApiError } from '../../api/errors.js'
import { FormField, Select } from '../forms/FormField.jsx'
import { TASK_STATUS_OPTIONS } from './taskFormValidation.js'

const ALL_STATUSES_VALUE = ''

/**
 * @param {string} status
 * @returns {string}
 */
function statusLabel(status) {
  const match = TASK_STATUS_OPTIONS.find((option) => option.value === status)
  return match?.label ?? status
}

/**
 * @param {string | null} dueDate
 * @returns {string}
 */
function formatDueDate(dueDate) {
  if (!dueDate) {
    return 'No due date'
  }
  const parsed = new Date(`${dueDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return dueDate
  }
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function TaskList() {
  const filterId = useId()
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES_VALUE)
  const [tasks, setTasks] = useState(/** @type {object[]} */ ([]))
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(/** @type {string | null} */ (null))
  const [emptyMessage, setEmptyMessage] = useState(/** @type {string | null} */ (null))

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setLoadError(null)
      setEmptyMessage(null)
      try {
        const params = statusFilter ? { status: statusFilter } : {}
        const data = await listTasks(params)
        if (cancelled) {
          return
        }
        setTasks(Array.isArray(data) ? data : [])
      } catch (err) {
        if (cancelled) {
          return
        }
        if (err instanceof ApiError && err.status === 404) {
          setTasks([])
          setEmptyMessage(err.detail || 'No tasks available.')
          return
        }
        if (err instanceof ApiError) {
          setLoadError(err.detail)
        } else {
          setLoadError('Unable to load tasks. Please try again.')
        }
        setTasks([])
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [statusFilter])

  return (
    <div className="task-list">
      <div className="task-list__toolbar">
        <FormField label="Filter by status" htmlFor={filterId}>
          <Select
            id={filterId}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            disabled={isLoading}
          >
            <option value={ALL_STATUSES_VALUE}>All statuses</option>
            {TASK_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      {isLoading ? (
        <p className="task-list__status" role="status">
          Loading tasks…
        </p>
      ) : loadError ? (
        <p className="form-banner form-banner--error" role="alert">
          {loadError}
        </p>
      ) : emptyMessage ? (
        <p className="task-list__empty" role="status">
          {emptyMessage}
        </p>
      ) : (
        <ul className="task-list__items">
          {tasks.map((task) => (
            <li
              key={task.id}
              className={`task-item${task.is_overdue ? ' task-item--overdue' : ''}`}
            >
              <div className="task-item__main">
                <h2 className="task-item__title">{task.title}</h2>
                <p className="task-item__meta">
                  <span className="task-item__status">{statusLabel(task.status)}</span>
                  <span className="task-item__due" aria-label={`Due date: ${formatDueDate(task.due_date)}`}>
                    {formatDueDate(task.due_date)}
                  </span>
                </p>
              </div>
              {task.is_overdue ? (
                <span className="task-badge task-badge--overdue">Overdue</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}