import { API_PATHS } from './paths.js'
import { apiDelete, apiGet, apiPatch, apiPost } from './client.js'

/**
 * @param {{ status?: string }} [params]
 */
export function listTasks(params = {}) {
  const search = new URLSearchParams()
  if (params.status) {
    search.set('status', params.status)
  }
  const query = search.toString()
  const path = query ? `${API_PATHS.tasks.list}?${query}` : API_PATHS.tasks.list
  return apiGet(path)
}

/**
 * @param {object} body
 */
export function createTask(body) {
  return apiPost(API_PATHS.tasks.list, body)
}

export function getTask(id) {
  return apiGet(API_PATHS.tasks.detail(id))
}

/**
 * @param {number | string} id
 * @param {object} body
 */
export function updateTask(id, body) {
  return apiPatch(API_PATHS.tasks.detail(id), body)
}

/**
 * Advance task status via status-only PATCH ({ status }).
 *
 * @param {number | string} id
 * @param {string} status
 */
export function changeTaskStatus(id, status) {
  return apiPatch(API_PATHS.tasks.detail(id), { status })
}

export function deleteTask(id) {
  return apiDelete(API_PATHS.tasks.detail(id))
}