import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { TaskListPage } from './TaskListPage.jsx'

vi.mock('../components/tasks/TaskList.jsx', () => ({
  TaskList: () => <div data-testid="task-list" />,
}))

describe('TaskListPage', () => {
  it('renders the task list and a New task link to create', () => {
    render(
      <MemoryRouter>
        <TaskListPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeInTheDocument()
    expect(screen.getByTestId('task-list')).toBeInTheDocument()
    const newTaskLink = screen.getByRole('link', { name: 'New task' })
    expect(newTaskLink).toHaveAttribute('href', '/tasks/create')
  })
})