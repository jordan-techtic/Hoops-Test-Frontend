export const TITLE_MIN_LENGTH = 3
export const TITLE_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 500

/** @type {{ value: string, label: string }[]} */
export const TASK_STATUS_OPTIONS = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

/**
 * Next status in the workflow cycle: todo → in_progress → done → todo.
 *
 * @param {string} currentStatus
 * @returns {string}
 */
export function getNextTaskStatus(currentStatus) {
  const index = TASK_STATUS_OPTIONS.findIndex((option) => option.value === currentStatus)
  const safeIndex = index === -1 ? 0 : index
  const nextIndex = (safeIndex + 1) % TASK_STATUS_OPTIONS.length
  return TASK_STATUS_OPTIONS[nextIndex].value
}

/**
 * @param {unknown} value
 * @returns {true | string}
 */
export function validateTaskTitle(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return 'Title is required.'
  }
  const length = value.trim().length
  if (length < TITLE_MIN_LENGTH) {
    return `Title must be at least ${TITLE_MIN_LENGTH} characters.`
  }
  if (length > TITLE_MAX_LENGTH) {
    return `Title must be at most ${TITLE_MAX_LENGTH} characters.`
  }
  return true
}

/**
 * @param {unknown} value
 * @returns {true | string}
 */
export function validateTaskDescription(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return 'Description is required.'
  }
  if (value.length > DESCRIPTION_MAX_LENGTH) {
    return `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters.`
  }
  return true
}

/**
 * @param {unknown} value
 * @returns {true | string}
 */
export function validateTaskStatus(value) {
  if (typeof value !== 'string' || value === '') {
    return 'Status is required.'
  }
  const allowed = TASK_STATUS_OPTIONS.map((option) => option.value)
  if (!allowed.includes(value)) {
    return 'Select a valid status.'
  }
  return true
}

/**
 * @param {unknown} value
 * @returns {true | string}
 */
export function validateTaskDueDate(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return 'Due date is required.'
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Enter a valid due date.'
  }
  const parsed = Date.parse(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed)) {
    return 'Enter a valid due date.'
  }
  return true
}