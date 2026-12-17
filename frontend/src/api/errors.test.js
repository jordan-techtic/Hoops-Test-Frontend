import { describe, expect, it } from 'vitest'
import { ApiError, errorFromResponse } from './errors.js'

describe('errorFromResponse', () => {
  it('parses structured API errors', async () => {
    const response = new Response(
      JSON.stringify({ detail: 'Invalid credentials', code: 'authentication_failed' }),
      { status: 401, statusText: 'Unauthorized' },
    )
    const err = await errorFromResponse(response)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(401)
    expect(err.detail).toBe('Invalid credentials')
    expect(err.code).toBe('authentication_failed')
  })

  it('parses empty-task list message shape', async () => {
    const response = new Response(JSON.stringify({ message: 'No tasks available.' }), {
      status: 404,
    })
    const err = await errorFromResponse(response)
    expect(err.detail).toBe('No tasks available.')
    expect(err.code).toBeUndefined()
  })
})