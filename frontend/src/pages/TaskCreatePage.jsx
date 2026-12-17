import { Link, useNavigate } from 'react-router-dom'
import { TaskCreateForm } from '../components/tasks/TaskCreateForm.jsx'

export function TaskCreatePage() {
  const navigate = useNavigate()

  return (
    <section className="page page--narrow">
      <header className="page__header">
        <h1>Create task</h1>
        <p className="page__lead">Add a new task with a title, description, status, and due date.</p>
      </header>
      <TaskCreateForm
        onCreated={() => {
          navigate('/app', { replace: true, state: { taskCreated: true } })
        }}
      />
      <p className="form-footer">
        <Link to="/app">Back to app</Link>
      </p>
    </section>
  )
}