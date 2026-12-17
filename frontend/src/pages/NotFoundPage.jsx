import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="page page--center">
      <h1>Page not found</h1>
      <p className="page__lead">The page you requested does not exist.</p>
      <Link className="btn btn--primary" to="/">
        Go home
      </Link>
    </section>
  )
}