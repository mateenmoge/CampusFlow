import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthShell from '../components/AuthShell'
import { PasswordField } from '../components/ui/Form'
import Icon from '../components/ui/Icon'

/**
 * Password reset, part 2. Supabase redirects here from the emailed link with a
 * recovery token; the SDK turns it into a short-lived session, and the user sets
 * a new password. Works only while that recovery session is active.
 */
export default function ResetPassword() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ready, setReady] = useState(false)
  const [done, setDone] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    // The link may arrive as a session or as a PASSWORD_RECOVERY event.
    supabase.auth.getSession().then(({ data }) => { if (active && data.session) setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setReady(true)
    })
    return () => { active = false; sub.subscription.unsubscribe() }
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    if (password.length < 8) { setErr('Use at least 8 characters.'); return }
    if (password !== confirm) { setErr('The two passwords do not match.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) { setErr(error.message); return }
    setDone(true)
    window.setTimeout(() => navigate('/dashboard'), 1200)
  }

  if (done) {
    return (
      <AuthShell title="Password updated" subtitle="Your new password is active. Taking you to your dashboard…">
        <div className="flex items-center gap-3 rounded-xl border border-success-600/25 bg-success-50 px-4 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-success-600 text-white">
            <Icon name="check" size={17} />
          </span>
          <p className="text-[13px] font-medium text-success-700">You can now use the new password to sign in.</p>
        </div>
      </AuthShell>
    )
  }

  if (!ready) {
    return (
      <AuthShell
        title="Reset link needed"
        subtitle="This page only works from the one-time link sent to your email."
        footer={<Link to="/login" className="hover:text-brand-700">Back to sign in</Link>}
      >
        <p className="text-sm leading-relaxed muted">
          Open the reset link from your inbox, or request a fresh one. Links expire and can only be used once.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link to="/forgot-password" className="btn-primary flex-1">Request a new link</Link>
          <Link to="/login" className="btn-secondary flex-1">Back to login</Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters. You’ll stay signed in on this device.">
      <form onSubmit={submit} className="space-y-4">
        <PasswordField
          label="New password" hint="Minimum 8 characters." id="pw"
          required minLength={8} autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          label="Confirm new password" id="pw2"
          required minLength={8} autoComplete="new-password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)}
          error={confirm.length > 0 && confirm !== password ? 'The two passwords do not match.' : undefined}
        />
        {err && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-danger-600/25 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger-700">
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {err}
          </p>
        )}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
      </form>
    </AuthShell>
  )
}
