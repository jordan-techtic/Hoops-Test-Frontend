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

  it('humanizes every field in a flattened multi-field message', () => {
    expect(
      humanizeApiErrorMessage(
        'new_password: Too short. confirm_password: Passwords do not match.',
      ),
    ).toBe('Too short. Confirm password: Passwords do not match.')
  })

  it('labels holiday field errors', () => {
    expect(humanizeApiErrorMessage('start_date: Enter a valid date.')).toBe(
      'Start date: Enter a valid date.',
    )
  })

  it('labels activity type field errors', () => {
    expect(humanizeApiErrorMessage('category_id: Category not found.')).toBe(
      'Category: Category not found.',
    )
  })
})