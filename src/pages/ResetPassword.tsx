import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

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
      <div className="max-w-md mx-auto card p-6 text-center">
        <p className="text-3xl">✅</p>
        <h1 className="text-xl font-bold mt-2">Password updated</h1>
        <p className="text-sm text-slate-600 mt-1">Taking you to your dashboard…</p>
      </div>
    )
  }

  if (!ready) {
    return (
      <div className="max-w-md mx-auto card p-6">
        <h1 className="text-2xl font-bold">Reset link needed</h1>
        <p className="mt-3 text-sm text-slate-600">
          This page only works from the one-time link sent to your email. Open that link, or request a new one.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/forgot-password" className="btn-primary">Request a new link</Link>
          <Link to="/login" className="btn-secondary">Back to login</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto card p-6">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div>
          <label className="label" htmlFor="pw">New password (min 8 characters)</label>
          <input id="pw" className="input" type="password" required minLength={8} autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pw2">Confirm new password</label>
          <input id="pw2" className="input" type="password" required minLength={8} autoComplete="new-password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
      </form>
    </div>
  )
}
