import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

/**
 * Second step at login, shown only for accounts with TOTP enrolled:
 * the password check leaves the session at aal1, and this raises it to aal2.
 */
export default function MfaVerify() {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [factorId, setFactorId] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => {
      const verified = data?.totp?.find((f) => f.status === 'verified')
      if (!verified) { navigate('/dashboard'); return }
      setFactorId(verified.id)
    })
  }, [navigate])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!factorId) return
    setBusy(true); setErr('')
    const challenge = await supabase.auth.mfa.challenge({ factorId })
    if (challenge.error) { setBusy(false); setErr(challenge.error.message); return }
    const verify = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code: code.trim() })
    setBusy(false)
    if (verify.error) { setErr('That code did not work. Check your authenticator app and try again.'); return }
    navigate('/dashboard')
  }

  return (
    <div className="max-w-md mx-auto card p-6">
      <h1 className="text-2xl font-bold">Enter your 6-digit code</h1>
      <p className="text-sm text-slate-600 mt-1">Open your authenticator app and type the current code for CampusFlow.</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div>
          <label className="label" htmlFor="code">Code</label>
          <input id="code" className="input font-mono text-lg tracking-widest" inputMode="numeric" maxLength={6}
            autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <button className="btn-primary w-full" disabled={busy || code.length !== 6}>
          {busy ? 'Verifying…' : 'Verify and continue'}
        </button>
        <button type="button" className="btn-secondary w-full" onClick={() => { supabase.auth.signOut(); navigate('/login') }}>
          Cancel and log out
        </button>
      </form>
    </div>
  )
}
