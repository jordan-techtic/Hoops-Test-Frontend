import { useEffect, useId, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuthStore } from '../../auth/authStore'
import { Button } from '../ui/Button'

type ProfileWorkspaceHeaderProps = {
  avatarSrc: string | null
  avatarInitials: string
}

export function ProfileWorkspaceHeader({
  avatarSrc,
  avatarInitials,
}: ProfileWorkspaceHeaderProps) {
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const signOut = useAuthStore((state) => state.signOut)
  const user = useAuthStore((state) => state.user)

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    function handlePointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  return (
    <header className="profile-workspace__header">
      <div className="profile-workspace__brand">
        <span className="profile-workspace__logo" aria-hidden>
          C
        </span>
        <span className="profile-workspace__brand-name">Chukar Cherries</span>
      </div>
      <nav className="profile-workspace__nav" aria-label="Workspace">
        <NavLink className="profile-workspace__nav-link" to="/calendar">
          <svg className="profile-workspace__nav-icon" aria-hidden viewBox="0 0 20 20" fill="none">
            <path
              d="M6.667 2.5v2.5M13.333 2.5v2.5M3.333 6.667h13.333M4.167 5.833h11.666c.69 0 1.25.56 1.25 1.25v10c0 .69-.56 1.25-1.25 1.25H4.167c-.69 0-1.25-.56-1.25-1.25v-10c0-.69.56-1.25 1.25-1.25Z"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Calendar
        </NavLink>
      </nav>
      <div className="profile-workspace__account" ref={menuRef}>
        <button
          type="button"
          className="profile-workspace__account-trigger"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="profile-workspace__account-avatar" aria-hidden>
            {avatarSrc ? (
              <img src={avatarSrc} alt="" />
            ) : (
              <span className="profile-workspace__account-initials">{avatarInitials}</span>
            )}
          </span>
          <span className="profile-workspace__account-label">
            {user?.username ?? 'Account'}
          </span>
          <svg className="profile-workspace__chevron" aria-hidden viewBox="0 0 16 16" fill="none">
            <path
              d="m4 6 4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {menuOpen ? (
          <AccountMenu id={menuId} onSignOut={() => signOut()} onClose={() => setMenuOpen(false)} />
        ) : null}
      </div>
    </header>
  )
}

type AccountMenuProps = {
  id: string
  onSignOut: () => void
  onClose: () => void
}

function AccountMenu({ id, onSignOut, onClose }: AccountMenuProps) {
  return (
    <ul id={id} className="profile-workspace__menu" role="menu">
      <li role="none">
        <NavLink
          className="profile-workspace__menu-item"
          role="menuitem"
          to="/my-profile"
          onClick={onClose}
        >
          My profile
        </NavLink>
      </li>
      <li role="none">
        <Button
          variant="ghost"
          type="button"
          className="profile-workspace__menu-signout"
          onClick={() => {
            onClose()
            onSignOut()
          }}
        >
          Sign out
        </Button>
      </li>
    </ul>
  )
}