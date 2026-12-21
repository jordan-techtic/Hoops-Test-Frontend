import { z } from 'zod'
import type { ProfilePatchBody } from '../api/types'
import { DJANGO_EMAIL_MAX_LENGTH, isValidDjangoEmail } from './djangoEmail'

const emailFieldSchema = z.string().max(DJANGO_EMAIL_MAX_LENGTH)

export const profileFormSchema = z.object({
  first_name: z.string().max(150),
  last_name: z.string().max(150),
  email: emailFieldSchema,
  phone: z.string().max(50),
  role: z.string().max(100),
  bio: z.string(),
})

export type ProfileFormValues = z.infer<typeof profileFormSchema>

export function validateProfileEmail(
  email: string,
  originalEmail: string,
): string | undefined {
  const trimmed = email.trim()
  const originalTrimmed = originalEmail.trim()

  if (trimmed === originalTrimmed) {
    return undefined
  }

  if (trimmed === '') {
    return undefined
  }

  if (!isValidDjangoEmail(trimmed)) {
    return 'Enter a valid email address.'
  }

  return undefined
}

export const passwordFormSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    new_password: z.string().min(1, 'Enter a new password.'),
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    message: 'New password and confirmation must match.',
    path: ['confirm_password'],
  })

export type PasswordFormValues = z.infer<typeof passwordFormSchema>

export function profileValuesToPatch(
  values: ProfileFormValues,
  options: { originalEmail: string },
): ProfilePatchBody {
  const patch: ProfilePatchBody = {
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    phone: values.phone.trim(),
    role: values.role.trim(),
    bio: values.bio.trim(),
  }

  const emailTrimmed = values.email.trim()
  const originalTrimmed = options.originalEmail.trim()
  if (emailTrimmed !== originalTrimmed) {
    patch.email = emailTrimmed
  }

  return patch
}