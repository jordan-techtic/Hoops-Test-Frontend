import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TaskList } from './TaskList.jsx'
import { ApiError } from '../../api/errors.js'

const { listTasksMock, changeTaskStatusMock } = vi.hoisted(() => ({
  listTasksMock: vi.fn(),
  changeTaskStatusMock: vi.fn(),
}))

vi.mock('../../api/tasksApi.js', () => ({
  listTasks: listTasksMock,
  changeTaskStatus: changeTaskStatusMock,
}))

const sampleTasks = [
  {
    id: 2,
    title: 'Newer task',
    status: 'todo',
    due_date: '2026-12-01',
    is_overdue: false,
  },
  {
    id: 1,
    title: 'Older overdue task',
    status: 'in_progress',
    due_date: '2020-01-01',
    is_overdue: true,
  },
]

describe('TaskList', () => {
  beforeEach(() => {
    listTasksMock.mockReset()
    changeTaskStatusMock.mockReset()
  })

  it('displays tasks returned by the API in order', async () => {
    listTasksMock.mockResolvedValue(sampleTasks)

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Newer task' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Older overdue task' })).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Newer task')
    expect(items[1]).toHaveTextContent('Older overdue task')
    expect(listTasksMock).toHaveBeenCalledWith({})
  })

  it('marks overdue tasks', async () => {
    listTasksMock.mockResolvedValue(sampleTasks)

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Older overdue task' })
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    const overdueItem = screen.getByRole('heading', { name: 'Older overdue task' }).closest('li')
    expect(overdueItem).toHaveClass('task-item--overdue')
  })

  it('shows a message when no tasks are available', async () => {
    listTasksMock.mockRejectedValue(new ApiError(404, 'No tasks available.', undefined, {}))

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    expect(await screen.findByText('No tasks found')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('shows no tasks found when the status filter returns no matches', async () => {
    const user = userEvent.setup()
    listTasksMock
      .mockResolvedValueOnce(sampleTasks)
      .mockRejectedValueOnce(new ApiError(404, 'No tasks available.', undefined, {}))

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Newer task' })

    await user.selectOptions(screen.getByLabelText(/filter by status/i), 'done')

    expect(await screen.findByText('No tasks found')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('shows loading state while fetching', () => {
    listTasksMock.mockReturnValue(new Promise(() => {}))

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    expect(screen.getByText('Loading tasks…')).toBeInTheDocument()
  })

  it('shows an error when the request fails', async () => {
    listTasksMock.mockRejectedValue(
      new ApiError(401, 'Authentication credentials were not provided.', 'not_authenticated'),
    )

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    expect(
      await screen.findByText('Authentication credentials were not provided.'),
    ).toBeInTheDocument()
  })

  it('filters tasks by status', async () => {
    const user = userEvent.setup()
    listTasksMock
      .mockResolvedValueOnce(sampleTasks)
      .mockResolvedValueOnce([
        {
          id: 3,
          title: 'Done item',
          status: 'done',
          due_date: null,
          is_overdue: false,
        },
      ])

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Newer task' })

    await user.selectOptions(screen.getByLabelText(/filter by status/i), 'done')

    await waitFor(() => {
      expect(listTasksMock).toHaveBeenLastCalledWith({ status: 'done' })
    })
    expect(await screen.findByRole('heading', { name: 'Done item' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Newer task' })).not.toBeInTheDocument()
  })

  it('shows validation error for an invalid status filter response', async () => {
    listTasksMock.mockRejectedValue(new ApiError(400, 'Invalid status filter.', 'invalid_status'))

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Invalid status filter.')).toBeInTheDocument()
  })

  it('links each task to the delete confirmation route', async () => {
    listTasksMock.mockResolvedValue(sampleTasks)

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Newer task' })

    const deleteLinks = screen.getAllByRole('link', { name: /^delete$/i })
    expect(deleteLinks).toHaveLength(2)
    expect(deleteLinks[0]).toHaveAttribute('href', '/tasks/2/delete')
    expect(deleteLinks[1]).toHaveAttribute('href', '/tasks/1/delete')
  })

  it('advances task status when the status control is clicked', async () => {
    const user = userEvent.setup()
    listTasksMock.mockResolvedValue(sampleTasks)
    changeTaskStatusMock.mockResolvedValue({
      success: true,
      message: 'Task status updated successfully.',
    })

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    const newerItem = (await screen.findByRole('heading', { name: 'Newer task' })).closest('li')
    const statusButton = newerItem.querySelector('.task-item__status-button')
    expect(statusButton).toHaveTextContent('To do')

    await user.click(statusButton)

    await waitFor(() => {
      expect(changeTaskStatusMock).toHaveBeenCalledWith(2, 'in_progress')
    })
    expect(statusButton).toHaveTextContent('In progress')
  })

  it('shows an error when status change fails', async () => {
    const user = userEvent.setup()
    listTasksMock.mockResolvedValue(sampleTasks)
    changeTaskStatusMock.mockRejectedValue(
      new ApiError(403, 'User does not have permission to change task status.', 'permission_denied'),
    )

    render(
      <MemoryRouter>
        <TaskList />
      </MemoryRouter>,
    )

    const newerItem = (await screen.findByRole('heading', { name: 'Newer task' })).closest('li')
    await user.click(newerItem.querySelector('.task-item__status-button'))

    expect(
      await screen.findByText('User does not have permission to change task status.'),
    ).toBeInTheDocument()
    expect(newerItem.querySelector('.task-item__status-button')).toHaveTextContent('To do')
  })
})