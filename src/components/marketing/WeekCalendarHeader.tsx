import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PREVIEW_AVATAR_SRC } from '../../api/previewData'
import { useAuthStore } from '../../auth/authStore'
import { useManageUsersPermission } from '../../auth/permissions'
import { isDesignPreview } from '../../config/env'
import { UserAvatar } from './UserAvatar'

type WeekCalendarHeaderProps = {
  avatarUrl?: string | null
  historicalView: boolean
  onHistoricalViewChange: (next: boolean) => void
}

export function WeekCalendarHeader({
  avatarUrl,
  historicalView,
  onHistoricalViewChange,
}: WeekCalendarHeaderProps) {
  const signOut = useAuthStore((state) => state.signOut)
  const canManageUsers = useManageUsersPermission()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [menuOpen])

  const headerAvatarSrc = isDesignPreview() ? PREVIEW_AVATAR_SRC : undefined

  return (
    <header className="mc-header wc-header">
      <div className="mc-header__inner">
        <div className="mc-header__brand">
          <img
            className="mc-header__logo"
            src="/assets/my-profile/chukar-logo.png"
            alt=""
            width={54}
            height={50}
          />
          <div className="mc-header__brand-text">
            <p className="mc-header__title">Marketing Calendar </p>
            <p className="mc-header__tagline">Plan · Create · Track · Grow</p>
          </div>
        </div>
        <div className="mc-header__actions">
          <div className="wc-header__historical" role="group" aria-label="Historical View">
            <img
              src="/assets/week-calendar/icon-refresh-ccw-clock.svg"
              alt=""
              width={16}
              height={16}
              aria-hidden
            />
            <span className="wc-header__historical-label">Historical View</span>
            <button
              type="button"
              className="wc-header__switch"
              role="switch"
              aria-checked={historicalView}
              aria-label="Historical View"
              onClick={() => onHistoricalViewChange(!historicalView)}
            >
              <span className="wc-header__switch-knob" />
            </button>
          </div>
          <button type="button" className="wc-header__export">
            <img
              src="/assets/week-calendar/icon-download.svg"
              alt=""
              width={16}
              height={16}
              aria-hidden
            />
            Export PDF
          </button>
          <div className="mc-header__account">
            <button
              ref={triggerRef}
              type="button"
              className="mc-header__account-trigger"
              aria-label="Account menu"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-controls={menuId}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <UserAvatar
                size={32}
                src={headerAvatarSrc}
                avatarUrl={headerAvatarSrc ? undefined : avatarUrl}
                alt=""
              />
              <img
                className="mc-header__chevron"
                src="/assets/my-profile/icon-chevron-down.svg"
                alt=""
                width={16}
                height={16}
                aria-hidden
              />
            </button>
            {menuOpen ? (
              <div
                ref={menuRef}
                id={menuId}
                className="mc-header__menu"
                role="menu"
                aria-label="Account"
              >
                <Link
                  className="mc-header__menu-item"
                  role="menuitem"
                  to="/my-profile"
                  onClick={() => setMenuOpen(false)}
                >
                  My Profile
                </Link>
                {canManageUsers ? (
                  <Link
                    className="mc-header__menu-item"
                    role="menuitem"
                    to="/manage-users"
                    onClick={() => setMenuOpen(false)}
                  >
                    Manage Users
                  </Link>
                ) : null}
                <Link
                  className="mc-header__menu-item"
                  role="menuitem"
                  to="/calendar/week"
                  onClick={() => setMenuOpen(false)}
                >
                  Week Calendar
                </Link>
                <Link
                  className="mc-header__menu-item"
                  role="menuitem"
                  to="/calendar/year"
                  onClick={() => setMenuOpen(false)}
                >
                  Annual Calendar
                </Link>
                <button
                  type="button"
                  className="mc-header__menu-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    signOut()
                  }}
                >
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  )
}