import type { ReactNode } from 'react'
import type { EventStatus, RegistrationStatus } from '../../lib/types'

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger'

const toneClass: Record<Tone, string> = {
  neutral: 'bg-canvas text-ink-700 border border-line',
  brand: 'bg-brand-50 text-brand-700',
  success: 'bg-success-50 text-success-700',
  warning: 'bg-warning-50 text-warning-700',
  danger: 'bg-danger-50 text-danger-700',
}

export default function Badge({ tone = 'neutral', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`badge ${toneClass[tone]} ${className}`}>{children}</span>
}

const eventTone: Record<EventStatus, Tone> = {
  draft: 'neutral',
  published: 'success',
  cancelled: 'danger',
  completed: 'brand',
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

const roleTone: Record<string, Tone> = { admin: 'danger', organizer: 'brand', student: 'neutral' }
export function RoleBadge({ role }: { role: string }) {
  return <Badge tone={roleTone[role] ?? 'neutral'}>{role.charAt(0).toUpperCase() + role.slice(1)}</Badge>
}
