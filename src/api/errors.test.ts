import { describe, expect, it } from 'vitest'
import { parseApiError } from './errors'

describe('parseApiError', () => {
  it('maps structured API errors', async () => {
    const response = new Response(
      JSON.stringify({ detail: 'Invalid credentials.', code: 'authentication_failed' }),
      { status: 401, statusText: 'Unauthorized' },
    )

    const error = await parseApiError(response)
    expect(error.status).toBe(401)
    expect(error.message).toBe('Invalid credentials.')
    expect(error.code).toBe('authentication_failed')
  })

  it('falls back when the body is not JSON', async () => {
    const response = new Response('plain text', { status: 500, statusText: 'Server Error' })
    const error = await parseApiError(response)
    expect(error.code).toBe('unknown_error')
    expect(error.message).toBe('Server Error')
  })

  it('maps management field errors without a detail key', async () => {
    const response = new Response(
      JSON.stringify({ errors: { name: ['This field may not be blank.'] } }),
      { status: 400, statusText: 'Bad Request' },
    )
    const error = await parseApiError(response)
    expect(error.code).toBe('invalid')
    expect(error.fieldErrors).toEqual({ name: ['This field may not be blank.'] })
    expect(error.message).toContain('name:')
  })

  it('maps holiday CSV row errors', async () => {
    const response = new Response(
      JSON.stringify({
        row_errors: [{ row: 3, field: 'end_date', message: 'End date cannot be earlier than the start date.' }],
      }),
      { status: 400, statusText: 'Bad Request' },
    )
    const error = await parseApiError(response)
    expect(error.rowErrors?.[0]).toEqual({
      row: 3,
      field: 'end_date',
      message: 'End date cannot be earlier than the start date.',
    })
    expect(error.message).toContain('Row 3')
  })
})