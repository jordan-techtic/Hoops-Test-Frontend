import { describe, expect, it } from 'vitest'
import { getApiBaseUrl, getApiRoot } from './env'

describe('env config', () => {
  it('reads the API base URL from the environment', () => {
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000')
    expect(getApiRoot()).toBe('http://127.0.0.1:8000/api')
  })
})