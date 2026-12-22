import { describe, expect, it } from 'vitest'
import { categoryFormSchema, formatCategoryCreatedDate } from './categoryValidation'

describe('categoryFormSchema', () => {
  it('accepts a named category', () => {
    const parsed = categoryFormSchema.safeParse({
      name: 'Promotions',
      description: 'Email, SMS, and other promotional sends',
      status: true,
    })
    expect(parsed.success).toBe(true)
  })

  it('requires a name and allows a blank description', () => {
    const blankName = categoryFormSchema.safeParse({
      name: '  ',
      description: '',
      status: true,
    })
    expect(blankName.success).toBe(false)
    if (!blankName.success) {
      expect(blankName.error.flatten().fieldErrors.name?.[0]).toMatch(/category name/i)
    }

    const blankDescription = categoryFormSchema.safeParse({
      name: 'Content',
      description: '',
      status: false,
    })
    expect(blankDescription.success).toBe(true)
  })

  it('formats created dates as short month day year', () => {
    expect(formatCategoryCreatedDate('2026-08-12T00:00:00Z')).toBe('Aug 12, 2026')
  })
})
