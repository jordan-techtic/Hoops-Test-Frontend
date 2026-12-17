export class ApiError extends Error {
  /**
   * @param {number} status
   * @param {string} detail
   * @param {string | undefined} code
   * @param {unknown} [body]
   */
  constructor(status, detail, code, body) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.code = code
    this.body = body
  }
}

/**
 * @param {Response} response
 * @returns {Promise<ApiError>}
 */
export async function errorFromResponse(response) {
  let body = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (body && typeof body === 'object') {
    if ('detail' in body && typeof body.detail === 'string') {
      return new ApiError(
        response.status,
        body.detail,
        typeof body.code === 'string' ? body.code : undefined,
        body,
      )
    }
    if ('message' in body && typeof body.message === 'string') {
      return new ApiError(response.status, body.message, undefined, body)
    }
  }
  return new ApiError(
    response.status,
    response.statusText || 'Request failed',
    undefined,
    body,
  )
}