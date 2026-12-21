import type { ApiErrorBody } from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly body: ApiErrorBody | undefined

  constructor(status: number, message: string, code: string, body?: ApiErrorBody) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.body = body
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let body: ApiErrorBody | undefined
  try {
    const json: unknown = await response.json()
    if (
      json &&
      typeof json === 'object' &&
      'detail' in json &&
      typeof (json as ApiErrorBody).detail === 'string' &&
      'code' in json &&
      typeof (json as ApiErrorBody).code === 'string'
    ) {
      body = json as ApiErrorBody
    }
  } catch {
    body = undefined
  }

  const message = body?.detail ?? (response.statusText || 'Request failed')
  const code = body?.code ?? 'unknown_error'
  return new ApiError(response.status, message, code, body)
}