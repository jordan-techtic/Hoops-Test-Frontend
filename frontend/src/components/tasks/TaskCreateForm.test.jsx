import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TaskCreateForm } from './TaskCreateForm.jsx'
import { ApiError } from '../../api/errors.js'
import { TITLE_MAX_LENGTH } from './taskFormValidation.js'

const { createTaskMock } = vi.hoisted(() => ({
  createTaskMock: vi.fn(),
}))

vi.mock('../../api/tasksApi.js', () => ({
  createTask: createTaskMock,
}))

describe('TaskCreateForm', () => {
  beforeEach(() => {
    createTaskMock.mockReset()
  })

  async function fillValidForm(user) {
    await user.type(screen.getByLabelText(/^title/i), 'New onboarding task')
    await user.type(screen.getByLabelText(/^description/i), 'Document the signup flow.')
    await user.selectOptions(screen.getByLabelText(/^status/i), 'in_progress')
    await user.type(screen.getByLabelText(/^due date/i), '2026-06-15')
  }

  it('creates a task when the form is valid', async () => {
    const user = userEvent.setup()
    const onCreated = vi.fn()
    createTaskMock.mockResolvedValue({
      id: 42,
      title: 'New onboarding task',
      description: 'Document the signup flow.',
      status: 'in_progress',
      due_date: '2026-06-15',
    })

    render(<TaskCreateForm onCreated={onCreated} />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /create task/i }))

    await waitFor(() => {
      expect(createTaskMock).toHaveBeenCalledWith({
        title: 'New onboarding task',
        description: 'Document the signup flow.',
        status: 'in_progress',
        due_date: '2026-06-15',
      })
    })
    expect(onCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, title: 'New onboarding task' }),
    )
  })

  it('shows validation errors when required fields are empty', async () => {
    const user = userEvent.setup()
    render(<TaskCreateForm />)

    await user.clear(screen.getByLabelText(/^due date/i))
    await user.click(screen.getByRole('button', { name: /create task/i }))

    expect(await screen.findByText('Title is required.')).toBeInTheDocument()
    expect(screen.getByText('Description is required.')).toBeInTheDocument()
    expect(screen.getByText('Due date is required.')).toBeInTheDocument()
    expect(createTaskMock).not.toHaveBeenCalled()
  })

  it('shows an error when the title is too short', async () => {
    const user = userEvent.setup()
    render(<TaskCreateForm />)

    await user.type(screen.getByLabelText(/^title/i), 'ab')
    await user.type(screen.getByLabelText(/^description/i), 'Valid description.')
    await user.type(screen.getByLabelText(/^due date/i), '2026-01-01')
    await user.click(screen.getByRole('button', { name: /create task/i }))

    expect(await screen.findByText('Title must be at least 3 characters.')).toBeInTheDocument()
    expect(createTaskMock).not.toHaveBeenCalled()
  })

  it('limits the title field to 100 characters', async () => {
    render(<TaskCreateForm />)
    const titleInput = screen.getByLabelText(/^title/i)
    expect(titleInput).toHaveAttribute('maxLength', String(TITLE_MAX_LENGTH))
  })

  it('shows an API error when task creation fails', async () => {
    const user = userEvent.setup()
    createTaskMock.mockRejectedValue(
      new ApiError(400, 'Title is required or invalid length.', 'invalid_title'),
    )

    render(<TaskCreateForm />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /create task/i }))

    expect(
      await screen.findByText('Title is required or invalid length.'),
    ).toBeInTheDocument()
  })

  it('disables the submit button while submitting', async () => {
    const user = userEvent.setup()
    let resolveCreate = /** @type {(value: object) => void} */ (() => {})
    createTaskMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
    )

    render(<TaskCreateForm />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /create task/i }))

    expect(screen.getByRole('button', { name: /creating/i })).toBeDisabled()
    resolveCreate({
      id: 1,
      title: 'New onboarding task',
      description: 'Document the signup flow.',
      status: 'in_progress',
      due_date: '2026-06-15',
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create task/i })).toBeEnabled()
    })
  })
})