import { getApiRoot } from '../config/env'
import { parseApiError } from './errors'
import type { HealthResponse } from './types'

export type HealthResult = HealthResponse & {
  httpStatus: number
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResult> {
  const response = await fetch(`${getApiRoot()}/health/`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (response.status !== 200 && response.status !== 503) {
    throw await parseApiError(response)
  }

  const data = (await response.json()) as HealthResponse
  return { ...data, httpStatus: response.status }
}