import { describe, expect, it } from 'vitest'
import { humanizeApiErrorMessage } from './apiErrorMessages'

describe('humanizeApiErrorMessage', () => {
  it('strips password field keys from validation detail', () => {
    expect(humanizeApiErrorMessage('current_password: Incorrect password.')).toBe(
      'Incorrect password.',
    )
  })

  it('labels non-password field errors', () => {
    expect(humanizeApiErrorMessage('email: Enter a valid email address.')).toBe(
      'Email address: Enter a valid email address.',
    )
  })

  it('humanizes every field prefix in a combined validation message', () => {
    expect(
      humanizeApiErrorMessage(
        'current_password: Incorrect password. confirm_password: Passwords do not match.',
      ),
    ).toBe('Incorrect password. Passwords do not match.')
  })
})