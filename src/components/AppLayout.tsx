import { useAuth } from '../context/AuthContext'
import AppShell from './AppShell'
import PublicShell from './PublicShell'

/**
 * Single layout switch: signed-in users get the application shell (sidebar + topbar),
 * everyone else gets the public marketing shell. Route protection is unchanged —
 * <ProtectedRoute> still decides access to each page.
 */
export default function AppLayout() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <span className="grid h-11 w-11 animate-pulse place-items-center rounded-xl bg-brand-600 text-white">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 17.5V9.5a6 6 0 0 1 12 0v8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-sm text-ink-500">Loading CampusFlow…</span>
        </div>
      </div>
    )
  }

  return user ? <AppShell /> : <PublicShell />
}
