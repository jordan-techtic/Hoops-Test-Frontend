import { describe, expect, it } from 'vitest'
import { getApiBaseUrl, getApiRoot, isDesignPreview } from './env'

describe('env helpers', () => {
  it('reads the API base URL from Vite env', () => {
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000')
    expect(getApiRoot()).toBe('http://127.0.0.1:8000/api')
  })

  it('keeps design preview off during unit tests', () => {
    expect(isDesignPreview()).toBe(false)
  })
})