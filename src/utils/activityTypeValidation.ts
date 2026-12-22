import { z } from 'zod'
import { isValidHexColor } from './color'

export const ACTIVITY_TYPE_ICONS = [
  { id: 'pencil', label: 'Pencil', src: '/assets/manage-activity-types/icon-pencil.svg' },
  { id: 'e-learning', label: 'E-learning', src: '/assets/manage-activity-types/icon-e-learning.svg' },
  { id: 'envelope', label: 'Envelope', src: '/assets/manage-activity-types/icon-envelope.svg' },
  { id: 'document', label: 'Document', src: '/assets/manage-activity-types/icon-document.svg' },
  { id: 'comment', label: 'Comment', src: '/assets/manage-activity-types/icon-comment.svg' },
  { id: 'megaphone', label: 'Megaphone', src: '/assets/manage-activity-types/icon-megaphone.svg' },
  { id: 'gamepad', label: 'Gamepad', src: '/assets/manage-activity-types/icon-gamepad.svg' },
] as const

export type ActivityTypeIconId = (typeof ACTIVITY_TYPE_ICONS)[number]['id']

export const SUGGESTED_COLORS = [
  '#A01028',
  '#C83B50',
  '#E85D04',
  '#DC8412',
  '#20A495',
  '#227C9D',
  '#6F2DBD',
  '#221C1D',
] as const

export function activityTypeIconSrc(icon: string): string {
  const match = ACTIVITY_TYPE_ICONS.find((item) => item.id === icon)
  return match?.src ?? ACTIVITY_TYPE_ICONS[0].src
}

export const activityTypeFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a title.')
    .max(255, 'Title is too long.'),
  description: z.string().trim().max(2000, 'Description is too long.'),
  icon: z.string().trim().min(1, 'Select an icon.'),
  category_id: z.number().int().positive('Select a category.'),
  color: z
    .string()
    .trim()
    .refine((value) => isValidHexColor(value), 'Enter a valid six-digit hexadecimal color code.'),
  status: z.boolean(),
})

export type ActivityTypeFormValues = z.infer<typeof activityTypeFormSchema>

export function formatActivityCreatedDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!match) {
    return isoDate
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
  return formatted.replace(/^Sep /, 'Sept ')
}
