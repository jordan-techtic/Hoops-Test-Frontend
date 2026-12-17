import { Link, useNavigate, useParams } from 'react-router-dom'
import { TaskEditForm } from '../components/tasks/TaskEditForm.jsx'

export function TaskEditPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const taskId = id ?? ''

  return (
    <section className="page page--narrow">
      <header className="page__header">
        <h1>Edit task</h1>
        <p className="page__lead">Update the title, description, status, and due date for this task.</p>
      </header>
      <TaskEditForm
        taskId={taskId}
        onUpdated={() => {
          navigate('/app', { replace: true, state: { taskUpdated: true } })
        }}
      />
      <p className="form-footer">
        <Link to="/app">Back to app</Link>
      </p>
    </section>
  )
}