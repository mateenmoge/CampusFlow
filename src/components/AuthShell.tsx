import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Icon from './ui/Icon'

/**
 * Auth surface: a narrow form column on paper, and beside it the three rules the
 * product actually enforces. No gradient panel, no marketing slogans.
 */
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
    <div className="mx-auto grid max-w-[1000px] gap-10 py-2 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-16 lg:py-6">
      <div className="w-full max-w-[420px]">
        <h1 className="display text-[26px] leading-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-[13px] leading-relaxed text-ink-700">{subtitle}</p>}
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-5 text-[13px] text-ink-500">{footer}</div>}
        <p className="mt-8 border-t border-line pt-4 text-[12px] text-ink-500">
          <Link to="/" className="hover:text-ink-900">← CampusFlow home</Link>
        </p>
      </div>

      <aside className="hidden border-t border-line-strong pt-4 lg:block">
        <p className="text-[12px] text-ink-500">What the register enforces</p>
        <ol className="mt-3 space-y-3">
          {[
            'One confirmed seat per event, held in a row lock.',
            'A ticket code exists only for a confirmed seat.',
            'Attendance is recorded once, and audited.',
          ].map((line, index) => (
            <li key={line} className="flex gap-3">
              <span className="figure shrink-0 text-[11px] text-ink-400">{String(index + 1).padStart(2, '0')}</span>
              <span className="text-[12.5px] leading-relaxed text-ink-700">{line}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 flex items-center gap-1.5 text-[11.5px] text-ink-400">
          <Icon name="lock" size={13} /> Supabase auth and row-level security
        </p>
      </aside>
    </div>
  )
}
