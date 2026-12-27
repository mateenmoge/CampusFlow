import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Icon from './ui/Icon'

/** Two-column auth surface: brand story on the left, the form card on the right. */
export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="mx-auto grid max-w-[1180px] gap-10 py-2 lg:grid-cols-2 lg:items-center lg:py-8">
      <div className="hidden lg:block">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-10 text-white">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{ backgroundImage: 'radial-gradient(circle at 78% 12%, rgba(66,99,235,0.5), transparent 55%)' }}
            aria-hidden="true"
          />
          <div className="relative">
            <h2 className="text-[26px] font-extrabold leading-tight tracking-tight">
              Your campus.<br />Every event.<br />One platform.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/60">
              Register once, hold a QR ticket, and let the platform handle capacity, waitlists and check-in.
            </p>
            <ul className="mt-8 space-y-3.5">
              {[
                ['ticket', 'Unique QR ticket for every confirmed seat'],
                ['shield', 'Capacity enforced by the database, not the browser'],
                ['bell', 'Instant notification when a waitlist seat opens'],
              ].map(([icon, text]) => (
                <li key={text} className="flex items-center gap-3 text-[13px] text-white/80">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10">
                    <Icon name={icon as 'ticket'} size={15} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-10 flex items-center gap-2 text-[11px] text-white/35">
              <Icon name="lock" size={13} /> Secured with Supabase Auth &amp; row-level security
            </div>
          </div>
        </div>
      </div>

      <div className="w-full">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="card p-6 sm:p-8">
            <h1 className="text-[24px] font-extrabold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm leading-relaxed muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-sm muted">{footer}</div>}
          <p className="mt-6 text-center text-xs muted">
            <Link to="/" className="hover:text-brand-700">← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
