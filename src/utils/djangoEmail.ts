/**
 * Port of Django EmailValidator local-part and domain rules, including `@localhost`.
 */
const DJANGO_EMAIL_USER_REGEX =
  /^[-!#$%&'*+/=?^_`{}|~0-9A-Z]+(\.[-!#$%&'*+/=?^_`{}|~0-9A-Z]+)*$/i
const DJANGO_EMAIL_DOMAIN_REGEX =
  /^[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)*$/i

export const DJANGO_EMAIL_MAX_LENGTH = 254

export function isValidDjangoEmail(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > DJANGO_EMAIL_MAX_LENGTH) {
    return false
  }
  if (!trimmed.includes('@')) {
    return false
  }

  const atIndex = trimmed.lastIndexOf('@')
  const localPart = trimmed.slice(0, atIndex)
  const domain = trimmed.slice(atIndex + 1)

  if (!DJANGO_EMAIL_USER_REGEX.test(localPart)) {
    return false
  }

  if (domain.toLowerCase() === 'localhost') {
    return true
  }

  return DJANGO_EMAIL_DOMAIN_REGEX.test(domain)
}