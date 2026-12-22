import type { ApiErrorBody, HolidayImportRowError } from './types'

export type ApiFieldErrors = Record<string, string[]>

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly body: ApiErrorBody | undefined
  readonly fieldErrors: ApiFieldErrors | undefined
  readonly rowErrors: HolidayImportRowError[] | undefined

  constructor(
    status: number,
    message: string,
    code: string,
    body?: ApiErrorBody,
    extras?: { fieldErrors?: ApiFieldErrors; rowErrors?: HolidayImportRowError[] },
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.body = body
    this.fieldErrors = extras?.fieldErrors
    this.rowErrors = extras?.rowErrors
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseFieldErrors(value: unknown): ApiFieldErrors | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const result: ApiFieldErrors = {}
  for (const [key, messages] of Object.entries(value)) {
    if (Array.isArray(messages) && messages.every((item) => typeof item === 'string')) {
      result[key] = messages
    } else if (typeof messages === 'string') {
      result[key] = [messages]
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

export function parseRowErrors(value: unknown): HolidayImportRowError[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  const rows: HolidayImportRowError[] = []
  for (const item of value) {
    if (!isRecord(item)) {
      continue
    }
    const { row, field, message } = item
    if (typeof row === 'number' && typeof field === 'string' && typeof message === 'string') {
      rows.push({ row, field, message })
    }
  }
  return rows.length > 0 ? rows : undefined
}

export function flattenFieldErrors(errors: ApiFieldErrors): string {
  return Object.entries(errors)
    .map(([field, messages]) => `${field}: ${messages.join(' ')}`)
    .join(' ')
}

export function flattenRowErrors(errors: HolidayImportRowError[]): string {
  return errors.map((error) => `Row ${error.row}, ${error.field}: ${error.message}`).join(' ')
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let json: unknown
  try {
    json = await response.json()
  } catch {
    return new ApiError(response.status, response.statusText || 'Request failed', 'unknown_error')
  }

  if (!isRecord(json)) {
    return new ApiError(response.status, response.statusText || 'Request failed', 'unknown_error')
  }

  const fieldErrors = parseFieldErrors(json.errors)
  const rowErrors = parseRowErrors(json.row_errors)
  const detail = typeof json.detail === 'string' ? json.detail : undefined
  const codeFromBody = typeof json.code === 'string' ? json.code : undefined

  const body: ApiErrorBody | undefined =
    detail !== undefined && codeFromBody !== undefined
      ? { detail, code: codeFromBody }
      : undefined

  const message =
    detail ??
    (rowErrors ? flattenRowErrors(rowErrors) : undefined) ??
    (fieldErrors ? flattenFieldErrors(fieldErrors) : undefined) ??
    (response.statusText || 'Request failed')

  const code =
    codeFromBody ??
    (fieldErrors || rowErrors ? 'invalid' : 'unknown_error')

  return new ApiError(response.status, message, code, body, { fieldErrors, rowErrors })
}
