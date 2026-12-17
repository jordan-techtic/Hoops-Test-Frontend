import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'

export function HomePage() {
  const { isAuthenticated, isLoading } = useAuth()

  return (
    <section className="page page--home">
      <header className="page__header">
        <h1>Welcome to Hoops</h1>
        <p className="page__lead">
          Manage tasks with your Django backend. Feature screens will be added in later tasks.
        </p>
      </header>
      {isLoading ? (
        <p className="page__status" role="status">
          Checking session…
        </p>
      ) : isAuthenticated ? (
        <p className="page__status page__status--success">
          You are signed in. Continue to the{' '}
          <Link to="/app">protected app area</Link>.
        </p>
      ) : (
        <p className="page__status">
          <Link to="/login">Sign in</Link> to access protected routes.
        </p>
      )}
    </section>
  )
}