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
function humanizeSingleFieldMessage(field: string, detail: string): string {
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

export function humanizeApiErrorMessage(message: string): string {
  const trimmed = message.trim()
  const segments = trimmed.split(/\s+(?=[a-zA-Z_][\w]*:)/)
  if (segments.length === 0) {
    return trimmed
  }

  const humanized = segments.map((segment) => {
    const match = /^([a-zA-Z_][\w]*):\s*(.+)$/s.exec(segment.trim())
    if (!match) {
      return segment.trim()
    }
    return humanizeSingleFieldMessage(match[1], match[2])
  })

  return humanized.join(' ')
}