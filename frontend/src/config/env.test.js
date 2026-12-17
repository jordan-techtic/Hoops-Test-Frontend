import { afterEach, describe, expect, it, vi } from 'vitest'
import { getApiBaseUrl, getApiPrefix } from './env.js'

describe('env config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('uses default API base URL when env var is unset', () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000')
    expect(getApiPrefix()).toBe('http://127.0.0.1:8000/api')
  })

  it('strips trailing slashes from configured base URL', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://example.test/')
    expect(getApiBaseUrl()).toBe('http://example.test')
    expect(getApiPrefix()).toBe('http://example.test/api')
  })
})