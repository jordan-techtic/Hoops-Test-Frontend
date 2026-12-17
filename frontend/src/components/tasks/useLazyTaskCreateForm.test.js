import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  TASK_CREATE_FORM_LOAD_ERROR,
  useLazyTaskCreateForm,
} from './useLazyTaskCreateForm.js'

const { loadTaskCreateFormModuleMock } = vi.hoisted(() => ({
  loadTaskCreateFormModuleMock: vi.fn(),
}))

vi.mock('./taskCreateFormLoader.js', () => ({
  loadTaskCreateFormModule: loadTaskCreateFormModuleMock,
}))

function MockForm() {
  return null
}

describe('useLazyTaskCreateForm', () => {
  beforeEach(() => {
    loadTaskCreateFormModuleMock.mockReset()
  })

  it('loads the create form module on success', async () => {
    loadTaskCreateFormModuleMock.mockResolvedValue({ TaskCreateForm: MockForm })
    const { result } = renderHook(() => useLazyTaskCreateForm())

    await act(async () => {
      await result.current.openTaskCreateForm()
    })

    await waitFor(() => {
      expect(result.current.isFormOpen).toBe(true)
    })
    expect(result.current.loadError).toBeNull()
    expect(result.current.TaskCreateForm).toBe(MockForm)
  })

  it('sets a load error when the module fails to import', async () => {
    loadTaskCreateFormModuleMock.mockRejectedValue(new Error('failed'))
    const { result } = renderHook(() => useLazyTaskCreateForm())

    await act(async () => {
      await result.current.openTaskCreateForm()
    })

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })
    expect(result.current.loadError).toBe(TASK_CREATE_FORM_LOAD_ERROR)
    expect(result.current.isFormOpen).toBe(false)
  })
})