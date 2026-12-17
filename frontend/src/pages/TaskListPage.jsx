import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TaskList } from '../components/tasks/TaskList.jsx'
import { useLazyTaskCreateForm } from '../components/tasks/useLazyTaskCreateForm.js'

export function TaskListPage() {
  const [listRefreshKey, setListRefreshKey] = useState(0)
  const { status, loadError, TaskCreateForm, openTaskCreateForm, isFormOpen } =
    useLazyTaskCreateForm()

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
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              void openTaskCreateForm()
            }}
            disabled={status === 'loading'}
            aria-expanded={isFormOpen}
            aria-controls="task-create-panel"
          >
            {status === 'loading' ? 'Opening…' : 'New task'}
          </button>
        </div>
      </header>

      {loadError ? (
        <p className="form-banner form-banner--error" role="alert">
          {loadError}
        </p>
      ) : null}

      {isFormOpen && TaskCreateForm ? (
        <section
          id="task-create-panel"
          className="task-create-panel"
          aria-labelledby="task-create-heading"
        >
          <h2 id="task-create-heading" className="task-create-panel__title">
            Create task
          </h2>
          <TaskCreateForm
            onCreated={() => {
              setListRefreshKey((current) => current + 1)
            }}
          />
        </section>
      ) : null}

      <TaskList refreshKey={listRefreshKey} />
      <p className="form-footer">
        <Link to="/app">Back to app</Link>
      </p>
    </section>
  )
}