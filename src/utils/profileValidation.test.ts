import { describe, expect, it } from 'vitest'
import { invitationEmailSchema } from './invitationValidation'
import { profileValuesToPatch, validateProfileEmail } from './profileValidation'

describe('profileValuesToPatch', () => {
  it('omits email when unchanged including empty', () => {
    const patch = profileValuesToPatch(
      {
        first_name: 'Amy',
        last_name: 'Morse',
        email: '',
        phone: '',
        role: 'Admin',
        bio: '',
      },
      { originalEmail: '' },
    )

    expect(patch).not.toHaveProperty('email')
    expect(patch).not.toHaveProperty('role')
    expect(patch.first_name).toBe('Amy')
  })

  it('includes email when it changes', () => {
    const patch = profileValuesToPatch(
      {
        first_name: 'Amy',
        last_name: 'Morse',
        email: 'new@example.com',
        phone: '',
        role: 'Admin',
        bio: '',
      },
      { originalEmail: 'old@example.com' },
    )

    expect(patch.email).toBe('new@example.com')
  })
})

describe('validateProfileEmail', () => {
  it('allows unchanged empty email', () => {
    expect(validateProfileEmail('', '')).toBeUndefined()
  })

  it('validates changed email using Django rules', () => {
    expect(validateProfileEmail('dev@localhost', '')).toBeUndefined()
    expect(validateProfileEmail('bad', '')).toBe('Enter a valid email address.')
  })
})

describe('invitationEmailSchema', () => {
  it('accepts localhost invitations rejected by strict Zod email', () => {
    const result = invitationEmailSchema.safeParse({ email: 'dev@localhost' })
    expect(result.success).toBe(true)
  })
})