import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  DELETE_CONFIRM_MESSAGE,
  TaskDeleteConfirmation,
} from './TaskDeleteConfirmation.jsx'
import { ApiError } from '../../api/errors.js'

const { getTaskMock, deleteTaskMock } = vi.hoisted(() => ({
  getTaskMock: vi.fn(),
  deleteTaskMock: vi.fn(),
}))

vi.mock('../../api/tasksApi.js', () => ({
  getTask: getTaskMock,
  deleteTask: deleteTaskMock,
}))

const existingTask = {
  id: 7,
  title: 'Task to remove',
  description: 'Description',
  status: 'todo',
  due_date: null,
}

function renderDialog(/** @type {import('react').ComponentProps<typeof TaskDeleteConfirmation>} */ props) {
  return render(
    <MemoryRouter>
      <TaskDeleteConfirmation {...props} />
    </MemoryRouter>,
  )
}

describe('TaskDeleteConfirmation', () => {
  beforeEach(() => {
    getTaskMock.mockReset()
    deleteTaskMock.mockReset()
    getTaskMock.mockResolvedValue({ ...existingTask })
  })

  it('shows the confirmation message after the task loads', async () => {
    renderDialog({ taskId: '7' })

    expect(screen.getByText(/loading task/i)).toBeInTheDocument()

    expect(await screen.findByText(DELETE_CONFIRM_MESSAGE)).toBeInTheDocument()
    expect(screen.getByTestId('delete-dialog-task-title')).toHaveTextContent('Task to remove')
    expect(getTaskMock).toHaveBeenCalledWith('7')
  })

  it('closes without deleting when cancel is clicked', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()

    renderDialog({ taskId: '7', onCancel })
    await screen.findByText(DELETE_CONFIRM_MESSAGE)

    await user.click(screen.getByRole('button', { name: /^cancel$/i }))

    expect(onCancel).toHaveBeenCalledOnce()
    expect(deleteTaskMock).not.toHaveBeenCalled()
  })

  it('deletes the task when confirmed', async () => {
    const user = userEvent.setup()
    const onDeleted = vi.fn()
    deleteTaskMock.mockResolvedValue(null)

    renderDialog({ taskId: '7', onDeleted })
    await screen.findByText(DELETE_CONFIRM_MESSAGE)

    await user.click(screen.getByRole('button', { name: /^delete task$/i }))

    await waitFor(() => {
      expect(deleteTaskMock).toHaveBeenCalledWith('7')
    })
    expect(onDeleted).toHaveBeenCalledOnce()
  })

  it('shows loading state while deleting', async () => {
    const user = userEvent.setup()
    let resolveDelete = /** @type {(value: null) => void} */ (() => {})
    deleteTaskMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve
        }),
    )

    renderDialog({ taskId: '7' })
    await screen.findByText(DELETE_CONFIRM_MESSAGE)

    await user.click(screen.getByRole('button', { name: /^delete task$/i }))

    expect(screen.getByRole('button', { name: /deleting/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^cancel$/i })).toBeDisabled()

    resolveDelete(null)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^delete task$/i })).toBeEnabled()
    })
  })

  it('shows an error when the task fails to load', async () => {
    getTaskMock.mockRejectedValue(new ApiError(404, 'Not found.', 'not_found'))

    renderDialog({ taskId: '999' })

    expect(await screen.findByText('Not found.')).toBeInTheDocument()
    expect(screen.queryByText(DELETE_CONFIRM_MESSAGE)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^delete task$/i })).toBeDisabled()
  })

  it('shows an error when deletion fails', async () => {
    const user = userEvent.setup()
    deleteTaskMock.mockRejectedValue(
      new ApiError(403, 'User does not have permission to delete tasks.', 'permission_denied'),
    )

    renderDialog({ taskId: '7' })
    await screen.findByText(DELETE_CONFIRM_MESSAGE)

    await user.click(screen.getByRole('button', { name: /^delete task$/i }))

    expect(
      await screen.findByText('User does not have permission to delete tasks.'),
    ).toBeInTheDocument()
    expect(deleteTaskMock).toHaveBeenCalledWith('7')
  })
})