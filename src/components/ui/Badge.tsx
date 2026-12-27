import type { ReactNode } from 'react'
import type { EventStatus, RegistrationStatus } from '../../lib/types'

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger'

const dotClass: Record<Tone, string> = {
  neutral: 'bg-ink-400',
  brand: 'bg-brand-600',
  success: 'bg-success-600',
  warning: 'bg-warning-600',
  danger: 'bg-danger-600',
}

const textClass: Record<Tone, string> = {
  neutral: 'text-ink-500',
  brand: 'text-brand-700',
  success: 'text-success-700',
  warning: 'text-warning-700',
  danger: 'text-danger-600',
}

/** Status is a dot and a word. No tinted pill, no fill to compete with the content. */
export default function Badge({ tone = 'neutral', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`badge ${textClass[tone]} ${className}`}>
      <span className={`badge-dot ${dotClass[tone]}`} aria-hidden="true" />
      {children}
    </span>
  )
}

const eventTone: Record<EventStatus, Tone> = {
  draft: 'neutral',
  published: 'success',
  cancelled: 'danger',
  completed: 'neutral',
}
const eventLabel: Record<EventStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  cancelled: 'Cancelled',
  completed: 'Completed',
}

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <Badge tone={eventTone[status]}>{eventLabel[status] ?? status}</Badge>
}

const regTone: Record<RegistrationStatus, Tone> = {
  confirmed: 'success',
  waitlisted: 'warning',
  cancelled: 'neutral',
  attended: 'brand',
  no_show: 'danger',
}
const regLabel: Record<RegistrationStatus, string> = {
  confirmed: 'Confirmed',
  waitlisted: 'Waitlisted',
  cancelled: 'Cancelled',
  attended: 'Attended',
  no_show: 'No-show',
}

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  return <Badge tone={regTone[status]}>{regLabel[status] ?? status}</Badge>
}

const roleTone: Record<string, Tone> = { admin: 'brand', organizer: 'neutral', student: 'neutral' }
export function RoleBadge({ role }: { role: string }) {
  return <Badge tone={roleTone[role] ?? 'neutral'}>{role.charAt(0).toUpperCase() + role.slice(1)}</Badge>
}
