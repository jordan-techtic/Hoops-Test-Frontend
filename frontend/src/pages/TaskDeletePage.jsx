import { useParams } from 'react-router-dom'
import { TaskDeleteConfirmation } from '../components/tasks/TaskDeleteConfirmation.jsx'

export function TaskDeletePage() {
  const { id } = useParams()
  const taskId = id ?? ''

  return <TaskDeleteConfirmation taskId={taskId} />
}