import { Link } from 'react-router-dom'
import { EventStatusBadge } from './ui/Badge'
import type { EventRow } from '../lib/types'

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit' })
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'short' })

/**
 * An event as a register entry: date leaf on the left in monospace, then the title,
 * the venue and a thin seat ledger built from real counts. No cover art, no monogram.
 */
export default function EventCard({
  event,
  seats,
  footer,
}: {
  event: EventRow
  seats?: { confirmed: number; capacity: number } | null
  footer?: React.ReactNode
}) {
  const start = new Date(event.start_at)
  const confirmed = seats?.confirmed ?? 0
  const capacity = seats?.capacity ?? event.capacity
  const left = Math.max(0, capacity - confirmed)
  const full = capacity > 0 && left === 0

  return (
    <article className="card card-hover flex flex-col">
      <div className="flex gap-3 p-4">
        <div className="w-10 shrink-0 border-r border-line pr-3 text-center">
          <p className="figure text-[19px] leading-none text-ink-900">{dayFmt.format(start)}</p>
          <p className="mt-1 text-[11px] leading-none text-ink-500">{monthFmt.format(start)}</p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-500">
            <span>{event.category}</span>
            <span aria-hidden="true">·</span>
            <EventStatusBadge status={event.status} />
          </div>

          <h3 className="mt-1 text-[15px] leading-snug font-medium">
            <Link to={`/events/${event.id}`} className="hover:underline hover:decoration-line-strong hover:underline-offset-2">
              {event.title}
            </Link>
          </h3>

          <p className="mt-1 truncate text-[12.5px] text-ink-500">{event.venue}</p>

          <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-line pt-2">
            <span className={`text-[11.5px] ${full ? 'text-brand-700' : 'text-ink-500'}`}>
              {full ? 'Full, waitlist open' : `${left} of ${capacity} seats left`}
            </span>
            <span className="figure text-[11px] text-ink-400">
              {event.waitlisted_count ? `${event.waitlisted_count} waiting` : ''}
            </span>
          </div>
        </div>
      </div>

      {footer && <div className="mt-auto border-t border-line px-4 py-2.5">{footer}</div>}
    </article>
  )
}
