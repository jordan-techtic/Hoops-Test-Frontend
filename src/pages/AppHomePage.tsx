import { Link } from 'react-router-dom'
import { useAuthStore } from '../auth/authStore'

export function AppHomePage() {
  const user = useAuthStore((state) => state.user)

  return (
    <section className="page">
      <h1 className="page__title">Application area</h1>
      <p className="page__lead">
        Signed in as <strong>{user?.username}</strong>. Feature screens build on this protected route.
      </p>
      <p>
        <Link className="text-link" to="/my-profile">
          Open my profile
        </Link>
      </p>
    </section>
  )
}