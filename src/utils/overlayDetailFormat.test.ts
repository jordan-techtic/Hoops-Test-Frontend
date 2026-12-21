import { describe, expect, it } from 'vitest'
import { formatAbTestingLabel } from './overlayDetailFormat'

describe('formatAbTestingLabel', () => {
  it('prefers ab_testing text when present', () => {
    expect(formatAbTestingLabel('Disabled', true)).toBe('Disabled')
  })

  it('formats boolean disabled when ab_testing is null', () => {
    expect(formatAbTestingLabel(null, true)).toBe('Disabled')
    expect(formatAbTestingLabel(null, false)).toBe('Enabled')
  })
})