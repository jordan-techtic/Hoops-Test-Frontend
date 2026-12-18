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
}

/**
 * Turns flattened API validation messages (e.g. `current_password: Incorrect password.`)
 * into text suitable for forms.
 */
export function humanizeApiErrorMessage(message: string): string {
  const trimmed = message.trim()
  const match = /^([a-zA-Z_][\w]*):\s*(.+)$/s.exec(trimmed)
  if (!match) {
    return trimmed
  }

  const [, field, detail] = match
  const detailTrimmed = detail.trim()

  if (field === 'current_password' || field === 'new_password' || field === 'confirm_password') {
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