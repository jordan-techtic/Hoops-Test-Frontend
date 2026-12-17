import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout.jsx'
import { HomePage } from '../pages/HomePage.jsx'
import { LoginPage } from '../pages/LoginPage.jsx'
import { NotFoundPage } from '../pages/NotFoundPage.jsx'
import { TaskCreatePage } from '../pages/TaskCreatePage.jsx'
import { TaskDeletePage } from '../pages/TaskDeletePage.jsx'
import { TaskEditPage } from '../pages/TaskEditPage.jsx'
import { TaskListPage } from '../pages/TaskListPage.jsx'
import { ProtectedRoute } from './ProtectedRoute.jsx'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="app" element={<HomePage />} />
          <Route path="tasks" element={<TaskListPage />} />
          <Route path="tasks/create" element={<TaskCreatePage />} />
          <Route path="tasks/edit/:id" element={<TaskEditPage />} />
          <Route path="tasks/:id/delete" element={<TaskDeletePage />} />
        </Route>
        <Route path="404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Route>
    </Routes>
  )
}