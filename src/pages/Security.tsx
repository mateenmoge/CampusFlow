import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useToast } from '../components/Toast'
import { PageHeader } from '../components/ui/Cards'
import { ConfirmDialog } from '../components/ui/Modal'
import { FormField } from '../components/ui/Form'
import Icon from '../components/ui/Icon'
import Badge from '../components/ui/Badge'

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
  const [disableId, setDisableId] = useState('')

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
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
    setDisableId('')
    if (error) { setError(error.message); return }
    toast.push('Two-factor authentication turned off.', 'info')
    loadFactors()
  }

  const active = factors.filter((f) => f.status === 'verified')

  return (
    <div className="max-w-[760px]">
      <PageHeader
        title="Security"
        description="Add a second step at login using any authenticator app — Google Authenticator, Authy, 1Password."
      />

      {error && (
        <p role="alert" className="notice notice-danger mb-4">
          <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {error}
        </p>
      )}

      <div className="card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-ink-700">
              <Icon name="shield" size={19} />
            </span>
            <div>
              <h2 className="text-[15px] font-medium">Two-factor authentication</h2>
              <p className="mt-0.5 text-[12.5px] muted">Time-based one-time codes from your authenticator app.</p>
            </div>
          </div>
          <Badge tone={active.length > 0 ? 'success' : 'warning'}>{active.length > 0 ? 'Enabled' : 'Not enabled'}</Badge>
        </div>

        {active.length > 0 ? (
          <div className="mt-5">
            <p className="text-[13px] leading-relaxed text-ink-700">
              You will be asked for a 6-digit code from your authenticator app after entering your password.
            </p>
            <ul className="mt-3 space-y-2">
              {active.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
                  <span className="flex items-center gap-2 text-[13px] font-medium">
                    <Icon name="lock" size={14} className="text-success-700" />
                    {f.friendly_name ?? 'Authenticator app'}
                  </span>
                  <button className="btn-danger btn-sm" onClick={() => setDisableId(f.id)}>Turn off</button>
                </li>
              ))}
            </ul>
          </div>
        ) : enrolling ? (
          <div className="mt-5">
            <p className="text-[13px] leading-relaxed text-ink-700">
              Scan this with your authenticator app, then enter the 6-digit code it shows.
            </p>
            <div className="mt-4 flex flex-col items-start gap-5 sm:flex-row">
              <div className="rounded border border-line bg-white p-2.5">
                <img src={enrolling.qr} alt="Two-factor enrolment QR code" width={150} height={150} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-ink-700">Can’t scan?</p>
                <p className="mt-0.5 text-[12px] muted">Enter this key manually in your app:</p>
                <code className="figure mt-1.5 block break-all rounded border border-line bg-surface p-2.5 text-[11.5px] leading-relaxed">{enrolling.secret}</code>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <FormField label="6-digit code" htmlFor="code" className="w-40">
                <input
                  id="code" className="input figure text-center text-lg tracking-widest" inputMode="numeric" maxLength={6}
                  placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </FormField>
              <button className="btn-primary" disabled={busy || code.length !== 6} onClick={confirmEnrol}>
                {busy ? 'Verifying…' : 'Turn on 2FA'}
              </button>
              <button className="btn-secondary" onClick={() => { setEnrolling(null); setCode('') }}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <p className="flex items-start gap-2 border-l-2 border-l-warning-600 pl-2.5 text-[12.5px] leading-relaxed text-warning-700">
              <Icon name="alert" size={14} className="mt-0.5 shrink-0" />
              Not enabled — a stolen password alone is currently enough to sign in.
            </p>
            <button className="btn-primary mt-4" disabled={busy} onClick={startEnrol}>
              {busy ? 'Preparing…' : 'Set up two-factor authentication'}
            </button>
          </div>
        )}
      </div>

      <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed muted">
        <Icon name="alert" size={14} className="mt-0.5 shrink-0" />
        Lost your authenticator? An admin can reset your account. Recovery codes are not implemented — keep access to your authenticator app.
      </p>

      <ConfirmDialog
        open={Boolean(disableId)}
        title="Turn off two-factor authentication?"
        description="Your account will be protected by password only until you enrol again."
        confirmLabel="Turn off 2FA"
        onConfirm={() => disable(disableId)}
        onCancel={() => setDisableId('')}
      />
    </div>
  )
}
