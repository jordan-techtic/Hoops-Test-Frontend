import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setTokens,
} from './tokenStorage.js'

describe('tokenStorage', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('stores and clears tokens', () => {
    setTokens({ access: 'a', refresh: 'r' })
    expect(getAccessToken()).toBe('a')
    expect(getRefreshToken()).toBe('r')
    setAccessToken('a2')
    expect(getAccessToken()).toBe('a2')
    clearTokens()
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
  })
})