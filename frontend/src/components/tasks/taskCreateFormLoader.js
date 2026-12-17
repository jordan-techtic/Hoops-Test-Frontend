/**
 * Lazy-load entry for the task create form (enables load-error handling and test mocking).
 * @returns {Promise<{ TaskCreateForm: import('react').ComponentType<object> }>}
 */
export function loadTaskCreateFormModule() {
  return import('./TaskCreateForm.jsx')
}