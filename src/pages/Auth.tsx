import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthShell from '../components/AuthShell'
import { FormField, PasswordField } from '../components/ui/Form'
import Icon from '../components/ui/Icon'

function Alert({ tone, children }: { tone: 'danger' | 'success'; children: React.ReactNode }) {
  const map = {
    danger: 'border-danger-600/25 bg-danger-50 text-danger-700',
    success: 'border-success-600/25 bg-success-50 text-success-700',
  }
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-[13px] font-medium ${map[tone]}`}>
      <Icon name={tone === 'danger' ? 'alert' : 'check'} size={15} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) {
      // One message for every credential failure: distinguishing "no such account"
      // from "wrong password" would let anyone enumerate campus email addresses.
      const credentialFailure = !error.status || error.status < 500
      setErr(credentialFailure ? 'Email or password is incorrect.' : 'Sign-in is temporarily unavailable. Try again shortly.')
      return
    }
    // If this account has 2FA enrolled, the session is only aal1 — ask for the code.
    const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') {
      navigate('/mfa')
      return
    }
    navigate('/dashboard')
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to manage your registrations, tickets and events."
      footer={<>New to CampusFlow? <Link className="font-semibold text-brand-700 hover:underline" to="/register">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Email address" htmlFor="email">
          <input
            id="email" className="input" type="email" autoComplete="email" required
            placeholder="you@college.edu" value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <PasswordField
          label="Password"
          id="password"
          autoComplete="current-password"
          required
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {err && <Alert tone="danger">{err}</Alert>}

        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        <div className="flex items-center justify-between text-[13px]">
          <Link className="font-semibold text-brand-700 hover:underline" to="/forgot-password">Forgot password?</Link>
          <Link className="muted hover:text-brand-700" to="/explore">Browse as guest</Link>
        </div>
      </form>
    </AuthShell>
  )
}

export function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [dept, setDept] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true)
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) { setErr(error.message); setBusy(false); return }
    if (data.user) {
      await supabase.from('profiles').upsert({ id: data.user.id, full_name: name, email, role: 'student', department: dept || null })
    }
    setBusy(false)
    setOk('Account created. You can now log in.')
    setTimeout(() => navigate('/login'), 1200)
  }

  return (
    <AuthShell
      title="Create your student account"
      subtitle="Free for students. Organizer and admin access is granted by an administrator — never self-selected."
      footer={<>Already have an account? <Link className="font-semibold text-brand-700 hover:underline" to="/login">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Full name" htmlFor="name">
          <input id="name" className="input" required placeholder="Aarav Sharma" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>

        <FormField label="Email address" htmlFor="email">
          <input id="email" className="input" type="email" required placeholder="you@college.edu" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </FormField>

        <FormField label="Department" hint="Optional — helps organizers group participants." htmlFor="dept">
          <input id="dept" className="input" placeholder="Computer Science" value={dept} onChange={(e) => setDept(e.target.value)} />
        </FormField>

        <PasswordField
          label="Password"
          hint="At least 6 characters."
          id="password"
          autoComplete="new-password"
          required
          minLength={6}
          placeholder="Create a password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="flex items-start gap-2 rounded-xl bg-canvas px-3.5 py-3 text-[12px] leading-relaxed muted">
          <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-ink-400" />
          Every new account starts as a <strong className="font-semibold text-ink-700">student</strong>. Roles are protected in the database, not just in this form.
        </div>

        {err && <Alert tone="danger">{err}</Alert>}
        {ok && <Alert tone="success">{ok}</Alert>}

        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  )
}
