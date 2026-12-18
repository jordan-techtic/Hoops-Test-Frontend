import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="page page--centered">
      <h1 className="page__title">Page not found</h1>
      <p className="page__lead">The route you requested does not exist.</p>
      <Link className="text-link" to="/">
        Return home
      </Link>
    </section>
  )
}