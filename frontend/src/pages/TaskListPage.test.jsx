import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TaskListPage } from './TaskListPage.jsx'
import { TASK_CREATE_FORM_LOAD_ERROR } from '../components/tasks/useLazyTaskCreateForm.js'

vi.mock('../components/tasks/TaskList.jsx', () => ({
  TaskList: () => <div data-testid="task-list" />,
}))

const { loadTaskCreateFormModuleMock } = vi.hoisted(() => ({
  loadTaskCreateFormModuleMock: vi.fn(),
}))

vi.mock('../components/tasks/taskCreateFormLoader.js', () => ({
  loadTaskCreateFormModule: loadTaskCreateFormModuleMock,
}))

function MockTaskCreateForm() {
  return <form aria-label="Create task form" />
}

describe('TaskListPage', () => {
  beforeEach(() => {
    loadTaskCreateFormModuleMock.mockReset()
  })

  it('renders the task list and a New task button', () => {
    render(
      <MemoryRouter>
        <TaskListPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeInTheDocument()
    expect(screen.getByTestId('task-list')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New task' })).toBeInTheDocument()
  })

  it('opens the task create form when New task is clicked', async () => {
    const user = userEvent.setup()
    loadTaskCreateFormModuleMock.mockResolvedValue({ TaskCreateForm: MockTaskCreateForm })

    render(
      <MemoryRouter>
        <TaskListPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'New task' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Create task' })).toBeInTheDocument()
    })
    expect(screen.getByRole('form', { name: 'Create task form' })).toBeInTheDocument()
    expect(loadTaskCreateFormModuleMock).toHaveBeenCalledTimes(1)
  })

  it('shows an error when the task form fails to load', async () => {
    const user = userEvent.setup()
    loadTaskCreateFormModuleMock.mockRejectedValue(new Error('chunk failed'))

    render(
      <MemoryRouter>
        <TaskListPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'New task' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(TASK_CREATE_FORM_LOAD_ERROR)
    expect(screen.queryByRole('heading', { name: 'Create task' })).not.toBeInTheDocument()
  })
})