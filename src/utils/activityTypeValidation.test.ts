import { describe, expect, it } from 'vitest'
import { activityTypeFormSchema, formatActivityCreatedDate } from './activityTypeValidation'
import { hexToHsv, hsvToHex, isValidHexColor, normalizeHexColor } from './color'

describe('activityTypeFormSchema', () => {
  it('accepts a complete activity type', () => {
    const parsed = activityTypeFormSchema.safeParse({
      name: 'Blog post',
      description: 'Publish URL or outline',
      icon: 'e-learning',
      category_id: 1,
      color: '#a21d35',
      status: true,
    })
    expect(parsed.success).toBe(true)
  })

  it('requires a title and a valid hex color', () => {
    const parsed = activityTypeFormSchema.safeParse({
      name: '  ',
      description: '',
      icon: 'e-learning',
      category_id: 1,
      color: 'red',
      status: true,
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.name?.[0]).toMatch(/title/i)
      expect(parsed.error.flatten().fieldErrors.color?.[0]).toMatch(/hexadecimal/i)
    }
  })

  it('formats September dates as Sept', () => {
    expect(formatActivityCreatedDate('2026-09-10T00:00:00Z')).toBe('Sept 10, 2026')
    expect(formatActivityCreatedDate('2026-08-01T00:00:00Z')).toBe('Aug 1, 2026')
  })
})

describe('color helpers', () => {
  it('normalizes and round-trips hex through HSV', () => {
    expect(isValidHexColor('#a01028')).toBe(true)
    expect(normalizeHexColor('#a01028')).toBe('#A01028')
    expect(hsvToHex(hexToHsv('#A01028'))).toMatch(/^#A0[0-2][0-9A-F]2[0-9A-F]$/)
  })
})
