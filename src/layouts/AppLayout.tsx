import { NavLink, Outlet } from 'react-router-dom'
import { useAuthStore } from '../auth/authStore'
import { Button } from '../components/ui/Button'

export function AppLayout() {
  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const signOut = useAuthStore((state) => state.signOut)

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="app-shell__header">
        <div className="app-shell__brand">
          <span className="app-shell__logo" aria-hidden>
            H
          </span>
          <span className="app-shell__title">Hoops</span>
        </div>
        <nav className="app-shell__nav" aria-label="Main">
          <NavLink className="app-shell__nav-link" to="/" end>
            Home
          </NavLink>
          <NavLink className="app-shell__nav-link" to="/app">
            App
          </NavLink>
        </nav>
        <div className="app-shell__actions">
          {status === 'authenticated' && user ? (
            <>
              <span className="app-shell__user" title={user.username}>
                {user.username}
              </span>
              <Button variant="ghost" type="button" onClick={() => signOut()}>
                Sign out
              </Button>
            </>
          ) : status === 'unauthenticated' ? (
            <NavLink className="app-shell__nav-link" to="/sign-in">
              Sign in
            </NavLink>
          ) : null}
        </div>
      </header>
      <main id="main-content" className="app-shell__main">
        <Outlet />
      </main>
      <footer className="app-shell__footer">
        <p>Hoops team workspace</p>
      </footer>
    </div>
  )
}