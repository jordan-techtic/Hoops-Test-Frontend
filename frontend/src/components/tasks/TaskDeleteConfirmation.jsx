import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteTask, getTask } from '../../api/tasksApi.js'
import { ApiError } from '../../api/errors.js'

export const DELETE_CONFIRM_MESSAGE = 'Are you sure you want to delete this task?'

/**
 * @param {{
 *   taskId: string
 *   onDeleted?: () => void
 *   onCancel?: () => void
 * }} props
 */
export function TaskDeleteConfirmation({ taskId, onDeleted, onCancel }) {
  const navigate = useNavigate()
  const titleId = useId()
  const cancelRef = useRef(/** @type {HTMLButtonElement | null} */ (null))

  const [isLoadingTask, setIsLoadingTask] = useState(true)
  const [loadError, setLoadError] = useState(/** @type {string | null} */ (null))
  const [taskTitle, setTaskTitle] = useState(/** @type {string | null} */ (null))
  const [deleteError, setDeleteError] = useState(/** @type {string | null} */ (null))
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoadingTask(true)
      setLoadError(null)
      setTaskTitle(null)
      try {
        const task = await getTask(taskId)
        if (cancelled) {
          return
        }
        setTaskTitle(task.title)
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

    load()

    return () => {
      cancelled = true
    }
  }, [taskId])

  const handleCancel = useCallback(() => {
    if (isDeleting) {
      return
    }
    if (onCancel) {
      onCancel()
      return
    }
    navigate('/tasks', { replace: true })
  }, [isDeleting, navigate, onCancel])

  useEffect(() => {
    if (isLoadingTask || loadError) {
      return
    }
    cancelRef.current?.focus()
  }, [isLoadingTask, loadError])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !isDeleting) {
        event.preventDefault()
        handleCancel()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [handleCancel, isDeleting])

  async function handleConfirm() {
    if (isDeleting || loadError || isLoadingTask) {
      return
    }
    setDeleteError(null)
    setIsDeleting(true)
    try {
      await deleteTask(taskId)
      if (onDeleted) {
        onDeleted()
      } else {
        navigate('/tasks', { replace: true })
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setDeleteError(err.detail)
      } else {
        setDeleteError('Unable to delete this task. Please try again.')
      }
    } finally {
      setIsDeleting(false)
    }
  }

  const dialogDisabled = isLoadingTask || Boolean(loadError) || isDeleting

  return (
    <div className="dialog-backdrop" data-testid="delete-dialog-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby="delete-dialog-message"
        className="dialog"
      >
        <h2 id={titleId} className="dialog__title">
          Delete task
        </h2>
        {taskTitle ? (
          <p className="dialog__subtitle" data-testid="delete-dialog-task-title">
            {taskTitle}
          </p>
        ) : null}

        {isLoadingTask ? (
          <p className="dialog__status" role="status">
            Loading task…
          </p>
        ) : loadError ? (
          <p className="form-banner form-banner--error" role="alert">
            {loadError}
          </p>
        ) : (
          <>
            <p id="delete-dialog-message" className="dialog__message">
              {DELETE_CONFIRM_MESSAGE}
            </p>
            {deleteError ? (
              <p className="form-banner form-banner--error" role="alert">
                {deleteError}
              </p>
            ) : null}
          </>
        )}

        <div className="form-actions dialog__actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn--ghost"
            onClick={handleCancel}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={handleConfirm}
            disabled={dialogDisabled}
          >
            {isDeleting ? 'Deleting…' : 'Delete task'}
          </button>
        </div>
      </div>
    </div>
  )
}