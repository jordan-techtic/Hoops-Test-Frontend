import { z } from 'zod'

export const profileFormSchema = z.object({
  first_name: z.string().max(150),
  last_name: z.string().max(150),
  email: z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(1, 'Enter a valid email address.').email('Enter a valid email address.')),
  phone: z.string().max(50),
  role: z.string().max(100),
  bio: z.string(),
})

export type ProfileFormValues = z.infer<typeof profileFormSchema>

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

export function profileValuesToPatch(values: ProfileFormValues): ProfileFormValues {
  return {
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    role: values.role.trim(),
    bio: values.bio.trim(),
  }
}