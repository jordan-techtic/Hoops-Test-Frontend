import { Link } from 'react-router-dom'
import { TaskList } from '../components/tasks/TaskList.jsx'

export function TaskListPage() {
  return (
    <section className="page">
      <header className="page__header">
        <div className="page__header-row">
          <div>
            <h1>Tasks</h1>
            <p className="page__lead">
              View tasks sorted by creation date, newest first. Filter by status or spot overdue
              items.
            </p>
          </div>
          <Link to="/tasks/create" className="btn btn--primary">
            New task
          </Link>
        </div>
      </header>
      <TaskList />
      <p className="form-footer">
        <Link to="/app">Back to app</Link>
      </p>
    </section>
  )
}