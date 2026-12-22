import { z } from 'zod'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const holidayFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter a holiday name.')
      .max(255, 'Holiday name is too long.'),
    start_date: z
      .string()
      .trim()
      .min(1, 'Enter a start date.')
      .regex(ISO_DATE, 'Enter a valid date.'),
    end_date: z
      .string()
      .trim()
      .min(1, 'Enter an end date.')
      .regex(ISO_DATE, 'Enter a valid date.'),
    status: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.end_date && values.start_date && values.end_date < values.start_date) {
      ctx.addIssue({
        code: 'custom',
        path: ['end_date'],
        message: 'End date cannot be earlier than the start date.',
      })
    }
  })

export type HolidayFormValues = z.infer<typeof holidayFormSchema>

export function formatHolidayDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) {
    return isoDate
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return isoDate
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function isSupportedHolidayCsv(file: File): boolean {
  const name = file.name.toLowerCase()
  return name.endsWith('.csv') || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel'
}
