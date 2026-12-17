import { useCallback, useState } from 'react'
import { loadTaskCreateFormModule } from './taskCreateFormLoader.js'

export const TASK_CREATE_FORM_LOAD_ERROR =
  'Unable to load the task form. Please try again.'

/**
 * @typedef {'idle' | 'loading' | 'ready' | 'error'} LazyTaskCreateFormStatus
 */

/**
 * @returns {{
 *   status: LazyTaskCreateFormStatus
 *   loadError: string | null
 *   TaskCreateForm: import('react').ComponentType<{ onCreated?: (task: object) => void }> | null
 *   openTaskCreateForm: () => Promise<void>
 *   isFormOpen: boolean
 * }}
 */
export function useLazyTaskCreateForm() {
  const [status, setStatus] = useState(/** @type {LazyTaskCreateFormStatus} */ ('idle'))
  const [loadError, setLoadError] = useState(/** @type {string | null} */ (null))
  const [TaskCreateForm, setTaskCreateForm] = useState(
    /** @type {import('react').ComponentType<{ onCreated?: (task: object) => void }> | null} */ (
      null
    ),
  )

  const openTaskCreateForm = useCallback(async () => {
    if (status === 'ready' && TaskCreateForm) {
      return
    }

    setStatus('loading')
    setLoadError(null)

    try {
      const module = await loadTaskCreateFormModule()
      setTaskCreateForm(() => module.TaskCreateForm)
      setStatus('ready')
    } catch {
      setTaskCreateForm(null)
      setLoadError(TASK_CREATE_FORM_LOAD_ERROR)
      setStatus('error')
    }
  }, [status, TaskCreateForm])

  return {
    status,
    loadError,
    TaskCreateForm,
    openTaskCreateForm,
    isFormOpen: status === 'ready' && TaskCreateForm !== null,
  }
}