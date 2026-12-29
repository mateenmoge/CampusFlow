import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../lib/types'

export default function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, profile, profileError, loading, refreshProfile, signOut } = useAuth()
  if (loading) return <div className="p-10" role="status" aria-label="Loading your account"><div className="skeleton h-8 w-64 mb-4" /><div className="skeleton h-40 w-full" /></div>
  if (!user) return <Navigate to="/login" replace />
  if (!profile) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <div className="card" role="alert">
          <h1 className="text-lg font-medium">Account access could not be verified</h1>
          <p className="mt-2 text-sm text-ink-600">
            Your profile is unavailable{profileError ? ' because it could not be loaded' : ''}. Protected pages remain locked.
          </p>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary btn-sm" onClick={() => { void refreshProfile() }}>Try again</button>
            <button className="btn-secondary btn-sm" onClick={() => { void signOut() }}>Sign out</button>
          </div>
        </div>
      </div>
    )
  }
  if (roles && !roles.includes(profile.role)) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}
