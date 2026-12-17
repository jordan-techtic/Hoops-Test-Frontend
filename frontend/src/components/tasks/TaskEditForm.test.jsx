import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TaskEditForm } from './TaskEditForm.jsx'
import { ApiError } from '../../api/errors.js'
import { TITLE_MAX_LENGTH } from './taskFormValidation.js'

const { getTaskMock, updateTaskMock } = vi.hoisted(() => ({
  getTaskMock: vi.fn(),
  updateTaskMock: vi.fn(),
}))

vi.mock('../../api/tasksApi.js', () => ({
  getTask: getTaskMock,
  updateTask: updateTaskMock,
}))

const existingTask = {
  id: 7,
  title: 'Existing task title',
  description: 'Existing description for the task.',
  status: 'todo',
  due_date: '2026-03-20',
}

describe('TaskEditForm', () => {
  beforeEach(() => {
    getTaskMock.mockReset()
    updateTaskMock.mockReset()
    getTaskMock.mockResolvedValue({ ...existingTask })
  })

  it('loads and displays existing task details', async () => {
    render(<TaskEditForm taskId="7" />)

    expect(screen.getByText(/loading task/i)).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })
    expect(screen.getByLabelText(/^description/i)).toHaveValue('Existing description for the task.')
    expect(screen.getByLabelText(/^status/i)).toHaveValue('todo')
    expect(screen.getByLabelText(/^due date/i)).toHaveValue('2026-03-20')
    expect(getTaskMock).toHaveBeenCalledWith('7')
  })

  it('saves changes when the form is valid', async () => {
    const user = userEvent.setup()
    const onUpdated = vi.fn()
    updateTaskMock.mockResolvedValue({
      ...existingTask,
      title: 'Updated task title',
      status: 'done',
    })

    render(<TaskEditForm taskId="7" onUpdated={onUpdated} />)
    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })

    await user.clear(screen.getByLabelText(/^title/i))
    await user.type(screen.getByLabelText(/^title/i), 'Updated task title')
    await user.selectOptions(screen.getByLabelText(/^status/i), 'done')
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(updateTaskMock).toHaveBeenCalledWith('7', {
        title: 'Updated task title',
        description: 'Existing description for the task.',
        status: 'done',
        due_date: '2026-03-20',
      })
    })
    expect(onUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Updated task title', status: 'done' }),
    )
  })

  it('shows validation errors for invalid submission', async () => {
    const user = userEvent.setup()
    render(<TaskEditForm taskId="7" />)
    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })

    await user.clear(screen.getByLabelText(/^title/i))
    await user.clear(screen.getByLabelText(/^description/i))
    await user.clear(screen.getByLabelText(/^due date/i))
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByText('Title is required.')).toBeInTheDocument()
    expect(screen.getByText('Description is required.')).toBeInTheDocument()
    expect(screen.getByText('Due date is required.')).toBeInTheDocument()
    expect(updateTaskMock).not.toHaveBeenCalled()
  })

  it('shows an error when the title is too short', async () => {
    const user = userEvent.setup()
    render(<TaskEditForm taskId="7" />)
    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })

    await user.clear(screen.getByLabelText(/^title/i))
    await user.type(screen.getByLabelText(/^title/i), 'ab')
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByText('Title must be at least 3 characters.')).toBeInTheDocument()
    expect(updateTaskMock).not.toHaveBeenCalled()
  })

  it('limits the title field to 100 characters', async () => {
    render(<TaskEditForm taskId="7" />)
    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })
    expect(screen.getByLabelText(/^title/i)).toHaveAttribute('maxLength', String(TITLE_MAX_LENGTH))
  })

  it('shows an API error when the task fails to load', async () => {
    getTaskMock.mockRejectedValue(new ApiError(404, 'Not found.', 'not_found'))

    render(<TaskEditForm taskId="999" />)

    expect(await screen.findByText('Not found.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save changes/i })).not.toBeInTheDocument()
  })

  it('shows an API error when saving fails', async () => {
    const user = userEvent.setup()
    updateTaskMock.mockRejectedValue(
      new ApiError(400, 'Invalid input data.', 'invalid_input'),
    )

    render(<TaskEditForm taskId="7" />)
    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByText('Invalid input data.')).toBeInTheDocument()
  })

  it('disables the submit button while saving', async () => {
    const user = userEvent.setup()
    let resolveUpdate = /** @type {(value: object) => void} */ (() => {})
    updateTaskMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve
        }),
    )

    render(<TaskEditForm taskId="7" />)
    await waitFor(() => {
      expect(screen.getByLabelText(/^title/i)).toHaveValue('Existing task title')
    })
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    resolveUpdate({ ...existingTask })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save changes/i })).toBeEnabled()
    })
  })
})