import { describe, expect, it } from 'vitest'
import { isValidDjangoEmail } from './djangoEmail'

describe('isValidDjangoEmail', () => {
  it('accepts common addresses and localhost domains', () => {
    expect(isValidDjangoEmail('user@example.com')).toBe(true)
    expect(isValidDjangoEmail('dev@localhost')).toBe(true)
  })

  it('rejects values without a domain part', () => {
    expect(isValidDjangoEmail('not-an-email')).toBe(false)
    expect(isValidDjangoEmail('')).toBe(false)
  })
})