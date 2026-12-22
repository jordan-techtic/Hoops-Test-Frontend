const FIELD_DISPLAY_NAMES: Record<string, string> = {
  current_password: 'Current password',
  new_password: 'New password',
  confirm_password: 'Confirm password',
  email: 'Email address',
  first_name: 'First name',
  last_name: 'Last name',
  phone: 'Phone number',
  role: 'Role',
  bio: 'Bio',
  name: 'Holiday name',
  start_date: 'Start date',
  end_date: 'End date',
  status: 'Status',
  file: 'File',
  icon: 'Icon',
  description: 'Description',
  category_id: 'Category',
  color: 'Color',
}

/**
 * Turns flattened API validation messages (e.g. `current_password: Incorrect password.`)
 * into text suitable for forms.
 */
function humanizeSingleFieldMessage(segment: string, multiField = false): string {
  const trimmed = segment.trim()
  const match = /^([a-zA-Z_][\w]*):\s*(.+)$/s.exec(trimmed)
  if (!match) {
    return trimmed
  }

  const [, field, detail] = match
  const detailTrimmed = detail.trim()

  if (field === 'current_password' || field === 'new_password' || field === 'confirm_password') {
    if (multiField && field === 'confirm_password') {
      return `${FIELD_DISPLAY_NAMES.confirm_password}: ${detailTrimmed}`
    }
    return detailTrimmed
  }

  const label =
    FIELD_DISPLAY_NAMES[field] ??
    field
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')

  return `${label}: ${detailTrimmed}`
}

export function humanizeApiErrorMessage(message: string): string {
  const trimmed = message.trim()
  const segments = trimmed.split(/\s+(?=[a-zA-Z_][\w]*:\s)/)
  if (segments.length <= 1) {
    return humanizeSingleFieldMessage(trimmed)
  }
  return segments.map((segment) => humanizeSingleFieldMessage(segment, true)).join(' ')
}