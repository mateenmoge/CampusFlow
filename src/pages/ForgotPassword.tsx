import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

/**
 * Password reset, part 1: request the email.
 * Part 2 lives in ResetPassword.tsx, which Supabase opens via the emailed link.
 */
export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState('')
  const navigate = useNavigate()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setBusy(false)
    // Deliberately identical response whether or not the address exists:
    // revealing it would let anyone enumerate campus email addresses.
    if (error && error.status !== 400) { setErr(error.message); return }
    setSent(true)
  }

  return (
    <div className="max-w-md mx-auto card p-6">
      <h1 className="text-2xl font-bold">Reset your password</h1>
      {sent ? (
        <>
          <p className="mt-3 text-sm text-slate-600">
            If <strong>{email}</strong> has a CampusFlow account, a reset link is on its way.
            The link can be used once and expires shortly.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Check your spam folder. Demo accounts use <code>@demo.test</code>, which cannot receive mail.
          </p>
          <button className="btn-secondary mt-5 w-full" onClick={() => navigate('/login')}>Back to login</button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <p className="text-sm text-slate-600">
            Enter your campus email and we’ll send a one-time link to choose a new password.
          </p>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          <p className="text-sm">Remembered it? <Link className="text-blue-700 font-semibold" to="/login">Log in</Link></p>
        </form>
      )}
    </div>
  )
}
