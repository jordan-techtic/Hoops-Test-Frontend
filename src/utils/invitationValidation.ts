import { z } from 'zod'
import { DJANGO_EMAIL_MAX_LENGTH, isValidDjangoEmail } from './djangoEmail'

export const invitationEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter an email address.')
    .max(DJANGO_EMAIL_MAX_LENGTH, 'Email is too long.')
    .refine((value) => isValidDjangoEmail(value), {
      message: 'Enter a valid email address.',
    }),
})

export type InvitationEmailValues = z.infer<typeof invitationEmailSchema>