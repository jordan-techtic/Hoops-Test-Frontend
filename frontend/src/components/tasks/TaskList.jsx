import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { changeTaskStatus, listTasks } from '../../api/tasksApi.js'
import { ApiError } from '../../api/errors.js'
import { FormField, Select } from '../forms/FormField.jsx'
import { getNextTaskStatus, TASK_STATUS_OPTIONS } from './taskFormValidation.js'

const ALL_STATUSES_VALUE = ''
export const EMPTY_TASKS_MESSAGE = 'No tasks found'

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

/**
 * @param {{ refreshKey?: number }} [props]
 */
export function TaskList({ refreshKey = 0 }) {
  const filterId = useId()
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES_VALUE)
  const [tasks, setTasks] = useState(/** @type {object[]} */ ([]))
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(/** @type {string | null} */ (null))
  const [emptyMessage, setEmptyMessage] = useState(/** @type {string | null} */ (null))
  const [statusChangeError, setStatusChangeError] = useState(/** @type {string | null} */ (null))
  const [updatingTaskId, setUpdatingTaskId] = useState(/** @type {number | null} */ (null))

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
          setEmptyMessage(EMPTY_TASKS_MESSAGE)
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
  }, [statusFilter, refreshKey])

  /**
   * @param {{ id: number, status: string }} task
   */
  async function handleStatusClick(task) {
    const nextStatus = getNextTaskStatus(task.status)
    setStatusChangeError(null)
    setUpdatingTaskId(task.id)
    try {
      await changeTaskStatus(task.id, nextStatus)
      setTasks((current) =>
        current.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)),
      )
    } catch (err) {
      if (err instanceof ApiError) {
        setStatusChangeError(err.detail)
      } else {
        setStatusChangeError('Unable to update task status. Please try again.')
      }
    } finally {
      setUpdatingTaskId(null)
    }
  }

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
        <>
          {statusChangeError ? (
            <p className="form-banner form-banner--error" role="alert">
              {statusChangeError}
            </p>
          ) : null}
          <ul className="task-list__items">
            {tasks.map((task) => {
              const label = statusLabel(task.status)
              const nextStatus = getNextTaskStatus(task.status)
              const nextLabel = statusLabel(nextStatus)
              const isUpdating = updatingTaskId === task.id

              return (
                <li
                  key={task.id}
                  className={`task-item${task.is_overdue ? ' task-item--overdue' : ''}`}
                >
                  <div className="task-item__main">
                    <h2 className="task-item__title">{task.title}</h2>
                    <p className="task-item__meta">
                      <button
                        type="button"
                        className="task-item__status-button"
                        onClick={() => handleStatusClick(task)}
                        disabled={isUpdating}
                        aria-label={`Status: ${label}. Activate to change to ${nextLabel}.`}
                      >
                        {label}
                      </button>
                      <span
                        className="task-item__due"
                        aria-label={`Due date: ${formatDueDate(task.due_date)}`}
                      >
                        {formatDueDate(task.due_date)}
                      </span>
                    </p>
                  </div>
                  <div className="task-item__aside">
                    {task.is_overdue ? (
                      <span className="task-badge task-badge--overdue">Overdue</span>
                    ) : null}
                    <Link
                      to={`/tasks/${task.id}/delete`}
                      className="btn btn--ghost task-item__delete"
                    >
                      Delete
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}