import type { ReactNode } from 'react'

/**
 * Page header: serif title, one secondary line, actions on the right.
 * No eyebrow kicker, no coloured labels above the title.
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="display text-[26px] leading-tight sm:text-[30px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[13px] leading-relaxed muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:pb-0.5">{actions}</div>}
    </div>
  )
}

/**
 * A figure with its label and a comparison. No icon tile, no sparkline: if the number
 * needs decoration to read, the number is wrong.
 */
export function StatCard({
  label,
  value,
  hint,
  emphasis = false,
}: {
  label: string
  value: ReactNode
  hint?: string
  /** The one figure on the screen that carries the stamp colour. */
  emphasis?: boolean
  icon?: string
  tone?: string
}) {
  return (
    <div className="px-4 py-4">
      <p className="text-[12px] text-ink-500">{label}</p>
      <p className={`figure mt-1.5 text-[26px] leading-none ${emphasis ? 'text-brand-600' : 'text-ink-900'}`}>{value}</p>
      {hint && <p className="mt-2 text-[12px] leading-snug text-ink-500">{hint}</p>}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  icon?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="display text-[17px]">{title}</p>
      {description && <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed muted">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

export function SectionHeading({ title, action, note }: { title: string; action?: ReactNode; note?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4 border-b border-line pb-2">
      <div>
        <h2 className="text-[15px] font-medium">{title}</h2>
        {note && <p className="mt-1 text-[12px] muted">{note}</p>}
      </div>
      {action}
    </div>
  )
}
