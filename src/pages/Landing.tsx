import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES, attachSeatCounts, type EventRow } from '../lib/types'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import Icon from '../components/ui/Icon'
import { fmtDateShort } from '../lib/types'

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit' })
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'short' })

export default function Landing() {
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true); setError('')
    const { data, error } = await fetchWithRetry(() =>
      supabase.from('events').select('*').eq('status', 'published').order('start_at', { ascending: true }).limit(12))
    if (error) { setError(error.message); setLoading(false); return }
    setEvents(await attachSeatCounts((data as EventRow[]) ?? []))
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const next = events[0]
  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of events) map.set(e.category, (map.get(e.category) ?? 0) + 1)
    return CATEGORIES.filter((c) => map.has(c)).map((c) => [c, map.get(c)!] as const)
  }, [events])

  return (
    <div>
      {/* ---------------- hero ----------------
          Asymmetric split: the copy on the left, and on the right the next real
          event as the app renders it, with its actual seat count. */}
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center lg:gap-14 lg:py-20 lg:px-8">
          <div className="rise">
            <p className="text-[12px] text-ink-500">CampusFlow · the register for clubs, cells and departments</p>

            <h1 className="display mt-4 text-[38px] leading-[1.05] sm:text-[52px] lg:text-[60px]">
              Your campus.
              <br />
              Every event.
              <br />
              One register.
            </h1>

            <p className="mt-5 max-w-[34rem] text-[15px] leading-relaxed text-ink-700">
              Announcements stop leaking across WhatsApp groups. Students register here, see a real seat
              count, hold a QR ticket, and get checked in at the door once. Organizers get the list,
              the waitlist and the attendance record without a spreadsheet.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/explore" className="btn-primary btn-lg">
                Browse events
              </Link>
              <Link to="/organizer/create" className="btn-secondary btn-lg">
                Organize one
              </Link>
            </div>

            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-5">
              {[
                ['Capacity', 'locked per event'],
                ['Tickets', 'one per confirmed seat'],
                ['Check-in', 'recorded once'],
              ].map(([term, value]) => (
                <div key={term}>
                  <dt className="text-[11px] text-ink-400">{term}</dt>
                  <dd className="text-[12.5px] text-ink-700">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* the product itself: a real next event, or the register's empty page */}
          <div className="rise">
            <div className="card">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <span className="text-[11px] text-ink-500">Next on the register</span>
                <Link to="/explore" className="text-[11px] text-ink-500 hover:text-ink-900">All events</Link>
              </div>

              {loading ? (
                <div className="space-y-2 p-4">
                  <div className="skeleton h-4 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                  <div className="skeleton h-3 w-1/3" />
                </div>
              ) : next ? (
                <div className="p-4">
                  <div className="flex gap-3">
                    <div className="w-10 shrink-0 border-r border-line pr-3 text-center">
                      <p className="figure text-[19px] leading-none">{dayFmt.format(new Date(next.start_at))}</p>
                      <p className="mt-1 text-[11px] leading-none text-ink-500">{monthFmt.format(new Date(next.start_at))}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[15px] leading-snug font-medium">{next.title}</p>
                      <p className="mt-1 text-[12px] text-ink-500">{next.venue} · {next.category}</p>
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-x-4 border-t border-line pt-2.5">
                    <div>
                      <dt className="text-[11px] text-ink-500">Seats taken</dt>
                      <dd className="figure mt-0.5 text-[13px]">
                        {next.confirmed_count ?? 0}
                        <span className="text-ink-400"> / {next.capacity}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-ink-500">Waitlist</dt>
                      <dd className="figure mt-0.5 text-[13px]">{next.waitlisted_count ?? 0}</dd>
                    </div>
                  </dl>

                  <Link to={`/events/${next.id}`} className="btn-secondary btn-sm mt-4 w-full">
                    Open event
                  </Link>
                </div>
              ) : (
                <div className="px-4 py-6 text-center">
                  <p className="text-[13px] text-ink-700">Nothing published yet</p>
                  <p className="mt-1 text-[12px] text-ink-500">The first event an organizer publishes appears here.</p>
                </div>
              )}
            </div>

            <p className="mt-3 px-1 text-[11.5px] leading-relaxed text-ink-400">
              Seats, waitlists and tickets above are read from the live database, not a mock-up.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- the register: upcoming events ---------------- */}
      <section className="mx-auto max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mb-5 flex items-end justify-between gap-4 border-b border-line pb-2">
          <div>
            <h2 className="text-[15px] font-medium">On the register</h2>
            <p className="mt-1 text-[12px] text-ink-500">Published events, earliest first</p>
          </div>
          <Link to="/explore" className="btn-ghost btn-sm">See all <Icon name="arrowRight" size={14} /></Link>
        </div>

        {loading ? (
          <CardGridSkeleton count={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : events.length === 0 ? (
          <div className="card px-6 py-10 text-center">
            <p className="display text-[17px]">No published events yet</p>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed muted">
              An organizer can publish the first one and it appears here immediately.
            </p>
            <Link to="/organizer/create" className="btn-secondary mt-5">Create an event</Link>
          </div>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {events.slice(0, 6).map((e) => (
              <li key={e.id}>
                <Link to={`/events/${e.id}`} className="group flex items-center gap-4 py-3.5 transition-colors hover:bg-surface">
                  <span className="figure w-24 shrink-0 whitespace-nowrap text-[12px] text-ink-500">{fmtDateShort(e.start_at).replace(' ', '\u00a0')}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-2">
                      {e.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-ink-500">{e.venue} · {e.category}</span>
                  </span>
                  <span
                    className={`w-24 shrink-0 text-right text-[11.5px] ${
                      (e.confirmed_count ?? 0) >= e.capacity ? 'text-brand-700' : 'text-ink-500'
                    }`}
                  >
                    {(e.confirmed_count ?? 0) >= e.capacity ? 'Waitlist' : `${e.capacity - (e.confirmed_count ?? 0)} left`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- categories, with real counts ---------------- */}
      {categoryCounts.length > 0 && (
        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[13px] text-ink-700">Browse by what the campus is running</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {categoryCounts.map(([category, count]) => (
                  <li key={category}>
                    <Link
                      to={`/explore?category=${encodeURIComponent(category)}`}
                      className="text-[13px] text-ink-700 hover:text-brand-700 hover:underline hover:underline-offset-2"
                    >
                      {category} <span className="figure text-[11px] text-ink-400">{count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* ---------------- how the register works ---------------- */}
      <section id="how-it-works" className="mx-auto max-w-[1120px] scroll-mt-16 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2 className="display text-[26px] leading-tight sm:text-[30px]">How the register works</h2>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-700">
              Every rule below runs inside Postgres. The browser asks, the database decides, and the
              audit log keeps the row.
            </p>
          </div>

          <ol className="divide-y divide-line border-y border-line">
            {[
              ['Register', 'A seat is confirmed or you join the waitlist in one transaction. Two students cannot take the last seat at the same time.'],
              ['Hold a ticket', 'Confirmed students receive a code issued by the database and rendered as a QR. Waitlisted students get nothing to show at the door.'],
              ['Check in', 'The organizer scans the code or types it. The first scan records attendance and the timestamp; the second is refused.'],
            ].map(([step, body], index) => (
              <li key={step} className="grid gap-2 py-5 sm:grid-cols-[40px_minmax(0,1fr)] sm:gap-6">
                <span className="figure text-[12px] text-ink-400">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <p className="text-[14px] font-medium">{step}</p>
                  <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink-700">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- who it is for ---------------- */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
          <div>
            <h2 className="text-[15px] font-medium">For students</h2>
            <ul className="mt-4 space-y-2.5 border-t border-line pt-4">
              {[
                'One place for what you are registered for and what is next.',
                'You always know whether you hold a seat or a waitlist place.',
                'Promotion off a waitlist is automatic, and it notifies you.',
                'The ticket lives in the app; no screenshot hunt at the gate.',
              ].map((line) => (
                <li key={line} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-700">
                  <span className="mt-2 h-px w-3 shrink-0 bg-line-strong" aria-hidden="true" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-[15px] font-medium">For clubs and organizers</h2>
            <ul className="mt-4 space-y-2.5 border-t border-line pt-4">
              {[
                'Draft, publish, edit and cancel an event with its registration window.',
                'The participant list, the waitlist and a CSV export, live.',
                'One announcement reaches every registered student in-app.',
                'Camera check-in with a typed code as the fallback at the desk.',
              ].map((line) => (
                <li key={line} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-700">
                  <span className="mt-2 h-px w-3 shrink-0 bg-line-strong" aria-hidden="true" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------------- closing ---------------- */}
      <section className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-6 border-t-2 border-ink-900 pt-8 sm:flex-row sm:items-end">
          <div>
            <h2 className="display text-[24px] leading-tight sm:text-[28px]">Start with the next event on the register</h2>
            <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-ink-700">
              A student account is free and instant. Organizer access is granted by an administrator, never
              selected at signup.
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/register" className="btn-primary">Create an account</Link>
            <Link to="/explore" className="btn-secondary">Browse events</Link>
          </div>
        </div>
      </section>
    </div>
  )
}
