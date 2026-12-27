import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'
import { useToast } from '../components/Toast'

interface Factor {
  id: string
  friendly_name?: string
  factor_type: string
  status: string
}

/**
 * Two-factor authentication (TOTP). Optional per account: nothing changes for
 * users who never enrol, and disabling removes the factor again.
 */
export default function Security() {
  const toast = useToast()
  const [factors, setFactors] = useState<Factor[]>([])
  const [enrolling, setEnrolling] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function loadFactors() {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) { setError(error.message); return }
    setFactors((data?.totp ?? []) as Factor[])
  }
  useEffect(() => { loadFactors() }, [])

  async function startEnrol() {
    setError(''); setBusy(true)
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `CampusFlow ${new Date().toLocaleDateString('en-IN')}` })
    setBusy(false)
    if (error) { setError(error.message); return }
    setEnrolling({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }

  async function confirmEnrol() {
    if (!enrolling) return
    setBusy(true); setError('')
    const challenge = await supabase.auth.mfa.challenge({ factorId: enrolling.id })
    if (challenge.error) { setBusy(false); setError(challenge.error.message); return }
    const verify = await supabase.auth.mfa.verify({ factorId: enrolling.id, challengeId: challenge.data.id, code: code.trim() })
    setBusy(false)
    if (verify.error) { setError(verify.error.message); return }
    toast.push('Two-factor authentication is on.', 'success')
    setEnrolling(null); setCode('')
    loadFactors()
  }

  async function disable(id: string) {
    if (!confirm('Turn off two-factor authentication for this account?')) return
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
    if (error) { setError(error.message); return }
    toast.push('Two-factor authentication turned off.', 'info')
    loadFactors()
  }

  const active = factors.filter((f) => f.status === 'verified')

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold">Security</h1>
      <p className="text-sm text-slate-600 mt-1">
        Add a second step at login using any authenticator app (Google Authenticator, Authy, 1Password…).
      </p>

      {error && <p role="alert" className="text-sm text-red-700 mt-3">{error}</p>}

      <div className="card p-5 mt-5">
        <h2 className="font-bold">Two-factor authentication</h2>
        {active.length > 0 ? (
          <>
            <p className="text-sm text-emerald-700 mt-1 font-semibold">Enabled</p>
            <p className="text-sm text-slate-600 mt-1">
              You will be asked for a 6-digit code from your authenticator app after entering your password.
            </p>
            <ul className="mt-3 space-y-2">
              {active.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2">
                  <span className="text-sm">{f.friendly_name ?? 'Authenticator app'}</span>
                  <button className="btn-danger" onClick={() => disable(f.id)}>Turn off</button>
                </li>
              ))}
            </ul>
          </>
        ) : enrolling ? (
          <div className="mt-3">
            <p className="text-sm text-slate-600">Scan this with your authenticator app, then enter the 6-digit code it shows.</p>
            <div className="mt-3 flex flex-col sm:flex-row items-start gap-4">
              <div className="bg-white p-2 rounded-xl border border-slate-200"><QRCodeSVG value={enrolling.qr} size={150} /></div>
              <div className="text-xs text-slate-600 flex-1">
                <p className="font-semibold text-slate-700">Can’t scan?</p>
                <p>Enter this key manually:</p>
                <code className="block mt-1 break-all font-mono bg-slate-100 rounded-lg p-2">{enrolling.secret}</code>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="label" htmlFor="code">6-digit code</label>
                <input id="code" className="input font-mono" inputMode="numeric" maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
              </div>
              <button className="btn-primary" disabled={busy || code.length !== 6} onClick={confirmEnrol}>
                {busy ? 'Verifying…' : 'Turn on 2FA'}
              </button>
              <button className="btn-secondary" onClick={() => { setEnrolling(null); setCode('') }}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-amber-800 mt-1">Not enabled — a stolen password alone is currently enough to sign in.</p>
            <button className="btn-primary mt-3" disabled={busy} onClick={startEnrol}>
              {busy ? 'Preparing…' : 'Set up two-factor authentication'}
            </button>
          </>
        )}
      </div>

      <p className="text-xs text-slate-500 mt-4">
        Lost your authenticator? An admin can reset your account. Recovery codes are not implemented —
        keep access to your authenticator app.
      </p>
    </div>
  )
}
