import { describe, expect, it, vi } from 'vitest'
import { resolvePreviewJson } from './preview'

vi.mock('../config/env', () => ({
  isDesignPreview: () => true,
}))

describe('preview calendar routes', () => {
  it('resolves calendar activities when the path includes query parameters', () => {
    const data = resolvePreviewJson<{ count: number }>(
      '/calendar/activities/?start=2026-09-01&end=2026-09-07',
      { method: 'GET' },
    )
    expect(data).toBeDefined()
    expect(typeof data?.count).toBe('number')
  })

  it('resolves calendar annotations when the path includes query parameters', () => {
    const data = resolvePreviewJson<{ observances: unknown[] }>(
      '/calendar/annotations/?start_date=2026-09-01&end_date=2026-09-07',
      { method: 'GET' },
    )
    expect(data).toBeDefined()
    expect(Array.isArray(data?.observances)).toBe(true)
  })

  it('resolves calendar activity detail by id', () => {
    const data = resolvePreviewJson<{ title: string }>(
      '/calendar/activities/preview-thanksgiving-preorder/',
      { method: 'GET' },
    )
    expect(data?.title).toMatch(/thanksgiving/i)
  })
})