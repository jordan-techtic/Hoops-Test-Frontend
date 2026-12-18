import { z } from 'zod'

export const invitationEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter an email address.')
    .email('Enter a valid email address.')
    .max(254, 'Email is too long.'),
})

export type InvitationEmailValues = z.infer<typeof invitationEmailSchema>