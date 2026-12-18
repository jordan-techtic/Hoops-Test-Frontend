import { ProfileWorkspaceHeader } from '../components/profile/ProfileWorkspaceHeader'
import { useAuthStore } from '../auth/authStore'

export function CalendarPage() {
  const user = useAuthStore((state) => state.user)

  return (
    <div className="profile-workspace">
      <ProfileWorkspaceHeader avatarSrc={null} avatarInitials={initialsFromUsername(user?.username)} />
      <main className="profile-workspace__main">
        <section className="profile-panel">
          <h1 className="profile-panel__title">Calendar</h1>
          <p className="profile-panel__lead">Your team calendar will appear here.</p>
        </section>
      </main>
    </div>
  )
}

function initialsFromUsername(username: string | undefined): string {
  if (!username) {
    return '?'
  }
  return username.slice(0, 2).toUpperCase()
}