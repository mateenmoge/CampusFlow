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
          <svg width="20" height="22" viewBox="0 0 18 20" fill="none" aria-hidden="true" className="text-ink-900">
            <path d="M2 19V9a7 7 0 0 1 14 0v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            <path d="M6 19v-8a3 3 0 0 1 6 0v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
          </svg>
          <span className="text-[12px] text-ink-500">Opening the register…</span>
        </div>
      </div>
    )
  }

  return user ? <AppShell /> : <PublicShell />
}
