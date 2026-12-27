import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthShell from '../components/AuthShell'
import { FormField } from '../components/ui/Form'
import Icon from '../components/ui/Icon'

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
    <AuthShell
      title={sent ? 'Check your inbox' : 'Reset your password'}
      subtitle={sent ? undefined : 'Enter your campus email and we’ll send a one-time link to choose a new password.'}
      footer={<>Remembered it? <Link className="font-medium text-brand-700 hover:underline" to="/login">Sign in</Link></>}
    >
      {sent ? (
        <div>
          <div className="flex items-start gap-3 border-l-2 border-l-success-600 pl-3">
            <span className="mt-0.5 hidden shrink-0">
              <Icon name="mail" size={14} />
            </span>
            <div>
              <p className="text-[13px] font-medium text-success-700">Reset link sent</p>
              <p className="mt-1 text-[13px] leading-relaxed text-success-700/85">
                If <strong className="font-medium">{email}</strong> has a CampusFlow account, a reset link is on its way.
                The link works once and expires shortly.
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed muted">
            Check your spam folder. Demo accounts use <code className="figure rounded border border-line bg-surface px-1 py-0.5 text-[11px]">@demo.test</code>, which cannot receive mail.
          </p>
          <button className="btn-secondary mt-5 w-full" onClick={() => navigate('/login')}>Back to sign in</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FormField label="Email address" htmlFor="email">
            <input id="email" className="input" type="email" required placeholder="you@college.edu" autoComplete="email"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          {err && (
            <p role="alert" className="notice notice-danger">
              <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {err}
            </p>
          )}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
    </AuthShell>
  )
}
