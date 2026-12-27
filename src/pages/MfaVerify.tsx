import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthShell from '../components/AuthShell'
import { FormField } from '../components/ui/Form'
import Icon from '../components/ui/Icon'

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
    <AuthShell
      title="Two-factor verification"
      subtitle="Enter the current 6-digit code from your authenticator app to finish signing in."
    >
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Authentication code" hint="Codes refresh every 30 seconds." htmlFor="code">
          <input
            id="code"
            className="input text-center font-mono text-[22px] tracking-[0.4em] tabular-nums"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
        </FormField>

        <div className="flex items-center gap-2 rounded-xl bg-canvas px-3.5 py-2.5 text-[12px] muted">
          <Icon name="shield" size={14} className="shrink-0 text-ink-400" />
          Your password alone is not enough to reach this account.
        </div>

        {err && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-danger-600/25 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger-700">
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {err}
          </p>
        )}

        <button className="btn-primary w-full" disabled={busy || code.length !== 6}>
          {busy ? 'Verifying…' : 'Verify and continue'}
        </button>
        <button type="button" className="btn-secondary w-full" onClick={() => { supabase.auth.signOut(); navigate('/login') }}>
          Cancel and log out
        </button>
      </form>
    </AuthShell>
  )
}
