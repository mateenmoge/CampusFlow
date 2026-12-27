import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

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
    <div className="max-w-md mx-auto card p-6">
      <h1 className="text-2xl font-bold">Login to CampusFlow</h1>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div><label className="label" htmlFor="email">Email</label><input id="email" className="input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" className="input" type="password" required value={password} onChange={e => setPassword(e.target.value)} /></div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</button>
      </form>
      <div className="mt-4 flex items-center justify-between text-sm">
        <Link className="text-blue-700 font-semibold" to="/forgot-password">Forgot password?</Link>
        <span>No account? <Link className="text-blue-700 font-semibold" to="/register">Sign up</Link></span>
      </div>
    </div>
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
    <div className="max-w-md mx-auto card p-6">
      <h1 className="text-2xl font-bold">Create student account</h1>
      <p className="text-sm text-slate-500 mt-1">New accounts are always students. Organizer/admin roles are granted by an admin — you cannot self-assign them.</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div><label className="label" htmlFor="name">Full name</label><input id="name" className="input" required value={name} onChange={e => setName(e.target.value)} /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" className="input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="dept">Department (optional)</label><input id="dept" className="input" value={dept} onChange={e => setDept(e.target.value)} /></div>
        <div><label className="label" htmlFor="password">Password (min 6 chars)</label><input id="password" className="input" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} /></div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {ok && <p className="text-sm text-emerald-600">{ok}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      </form>
      <p className="text-sm mt-4">Have an account? <Link className="text-blue-700 font-semibold" to="/login">Login</Link></p>
    </div>
  )
}
