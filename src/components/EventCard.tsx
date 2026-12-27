import { Link } from 'react-router-dom'
import EventCover from './EventCover'
import Badge, { EventStatusBadge } from './ui/Badge'
import Icon from './ui/Icon'
import { fmtDate, type EventRow } from '../lib/types'

/**
 * Event card used on the landing page, discovery grid and organizer lists.
 * Seats come from the real `event_seat_counts_for` RPC result passed in by the page.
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
  const full = seats ? seats.confirmed >= seats.capacity : false
  const fillPct = seats && seats.capacity > 0 ? Math.min(100, Math.round((seats.confirmed / seats.capacity) * 100)) : 0

  return (
    <article className="card card-hover flex flex-col overflow-hidden">
      <Link to={`/events/${event.id}`} className="block" tabIndex={-1} aria-hidden="true">
        <EventCover category={event.category} title={event.title} size="md" />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2 mb-2.5">
          <Badge tone="brand">{event.category}</Badge>
          <EventStatusBadge status={event.status} />
        </div>

        <h3 className="text-[15px] font-bold leading-snug">
          <Link to={`/events/${event.id}`} className="hover:text-brand-700 focus-visible:outline-none focus-visible:underline">
            {event.title}
          </Link>
        </h3>

        <p className="mt-1.5 text-[13px] muted line-clamp-2 leading-relaxed">{event.description}</p>

        <dl className="mt-3 space-y-1.5 text-[13px] text-ink-600">
          <div className="flex items-center gap-2">
            <Icon name="calendar" size={14} className="text-ink-400 shrink-0" />
            <dt className="sr-only">Date</dt>
            <dd>{fmtDate(event.start_at)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Icon name="pin" size={14} className="text-ink-400 shrink-0" />
            <dt className="sr-only">Venue</dt>
            <dd className="truncate">{event.venue}</dd>
          </div>
        </dl>

        {seats && (
          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-ink-500 mb-1.5">
              <span className="tabular-nums">{seats.confirmed} / {seats.capacity} seats filled</span>
              <span className={full ? 'text-danger-600 font-semibold' : 'text-success-600 font-semibold'}>
                {full ? 'Waitlist only' : `${seats.capacity - seats.confirmed} left`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
              <div
                className={full ? 'h-full rounded-full bg-danger-500' : 'h-full rounded-full bg-brand-600'}
                style={{ width: `${Math.max(fillPct, full ? 100 : 2)}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-auto pt-4">{footer}</div>
      </div>
    </article>
  )
}
