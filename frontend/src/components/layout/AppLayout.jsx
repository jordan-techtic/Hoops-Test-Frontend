import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.jsx'

export function AppLayout() {
  const { isAuthenticated, user, logout } = useAuth()

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <NavLink to="/" className="app-header__logo">
            Hoops
          </NavLink>
        </div>
        <nav className="app-header__nav" aria-label="Main">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
          >
            Home
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink
                to="/app"
                className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
              >
                App
              </NavLink>
              <span className="app-header__user" aria-live="polite">
                {user?.username}
              </span>
              <button type="button" className="btn btn--ghost" onClick={logout}>
                Sign out
              </button>
            </>
          ) : (
            <NavLink
              to="/login"
              className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
            >
              Sign in
            </NavLink>
          )}
        </nav>
      </header>
      <main className="app-main" id="main-content">
        <Outlet />
      </main>
      <footer className="app-footer">
        <p>Task management · Hoops frontend</p>
      </footer>
    </div>
  )
}