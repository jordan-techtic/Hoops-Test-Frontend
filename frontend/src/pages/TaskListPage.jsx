import { Link } from 'react-router-dom'
import { TaskList } from '../components/tasks/TaskList.jsx'

export function TaskListPage() {
  return (
    <section className="page">
      <header className="page__header">
        <h1>Tasks</h1>
        <p className="page__lead">
          View tasks sorted by creation date, newest first. Filter by status or spot overdue items.
        </p>
      </header>
      <TaskList />
      <p className="form-footer">
        <Link to="/tasks/create">Create a task</Link>
        {' · '}
        <Link to="/app">Back to app</Link>
      </p>
    </section>
  )
}