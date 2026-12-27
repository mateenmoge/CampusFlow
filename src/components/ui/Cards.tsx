import type { ReactNode } from 'react'
import Icon, { type IconName } from './Icon'

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string
  description?: string
  eyebrow?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-[26px] sm:text-[28px] font-bold leading-tight">{title}</h1>
        {description && <p className="muted text-sm mt-1.5 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: IconName
  tone?: 'brand' | 'success' | 'warning' | 'danger' | 'navy'
}) {
  const toneMap = {
    brand: 'bg-brand-50 text-brand-700',
    success: 'bg-success-50 text-success-700',
    warning: 'bg-warning-50 text-warning-700',
    danger: 'bg-danger-50 text-danger-700',
    navy: 'bg-canvas text-navy-900',
  }
  return (
    <div className="panel">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium muted">{label}</p>
        {icon && (
          <span className={`grid h-9 w-9 place-items-center rounded-xl ${toneMap[tone]}`}>
            <Icon name={icon} size={18} />
          </span>
        )}
      </div>
      <p className="text-[28px] font-bold leading-tight mt-2 tabular-nums">{value}</p>
      {hint && <p className="text-xs muted mt-1">{hint}</p>}
    </div>
  )
}

export function EmptyState({
  icon = 'compass',
  title,
  description,
  action,
}: {
  icon?: IconName
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="card px-6 py-12 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <Icon name={icon} size={22} />
      </span>
      <p className="font-semibold mt-4">{title}</p>
      {description && <p className="text-sm muted mt-1.5 max-w-md mx-auto leading-relaxed">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="text-[17px] font-bold">{title}</h2>
      {action}
    </div>
  )
}
