import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { attachSeatCounts, fmtDate, seatsLeft, type Announcement, type EventRow, type RegisterResult } from '../lib/types'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import EventCover from '../components/EventCover'
import { EventStatusBadge } from '../components/ui/Badge'
import Icon from '../components/ui/Icon'

function NotFoundInline() {
  return (
    <div className="card mx-auto max-w-lg px-6 py-12 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-canvas text-ink-400">
        <Icon name="compass" size={22} />
      </span>
      <h1 className="mt-4 text-lg font-bold">This event isn’t available</h1>
      <p className="mt-1.5 text-sm leading-relaxed muted">It may be unpublished, cancelled, or not open to you.</p>
      <Link to="/explore" className="btn-primary mt-5">Browse events</Link>
    </div>
  )
}

export default function EventDetail() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [event, setEvent] = useState<EventRow | null>(null)
  const [ann, setAnn] = useState<Announcement[]>([])
  const [result, setResult] = useState<RegisterResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notFound, setNotFound] = useState(false)

  async function load() {
    if (!id) return
    setLoading(true); setLoadError(''); setNotFound(false)
    // Fired together instead of in sequence: seat counts and announcements do not depend on each other.
    const [evRes, annRes] = await Promise.all([
      fetchWithRetry(() => supabase.from('events').select('*').eq('id', id).single(), { retries: 1 }),
      fetchWithRetry(() => supabase.from('event_announcements').select('*').eq('event_id', id).order('created_at', { ascending: false })),
    ])
    if (evRes.error) {
      // PGRST116 = "0 rows": the event genuinely isn't visible to this user (RLS or deleted).
      if (evRes.error.code === 'PGRST116') setNotFound(true)
      else setLoadError(evRes.error.message)
      setLoading(false)
      return
    }
    const [withCounts] = await attachSeatCounts(evRes.data ? [evRes.data as EventRow] : [])
    setEvent(withCounts ?? null)
    setAnn((annRes.data as Announcement[]) ?? [])
    setLoading(false)
  }
  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id])

  async function register() {
    if (!id) return
    setBusy(true); setErr(''); setResult(null)
    const { data, error } = await supabase.rpc('register_for_event', { p_event_id: id })
    setBusy(false)
    if (error) { setErr(error.message); return }
    setResult(data as RegisterResult)
    load()
  }

  if (loadError) return <ErrorState message={loadError} onRetry={load} />
  if (notFound) return <NotFoundInline />
  if (loading || !event) {
    return (
      <div className="grid gap-6 lg:grid-cols-3" role="status" aria-live="polite">
        <div className="space-y-4 lg:col-span-2"><div className="skeleton h-52" /><div className="skeleton h-40" /></div>
        <div className="skeleton h-64" />
      </div>
    )
  }

  const left = seatsLeft(event)
  const confirmedCount = event.confirmed_count ?? 0
  const waitlisted = event.waitlisted_count ?? 0
  const fillPct = event.capacity > 0 ? Math.min(100, Math.round((confirmedCount / event.capacity) * 100)) : 0
  const full = left === 0
  const closed = event.status !== 'published'
  const isOwner = profile && event.organizer_id === profile.id

  return (
    <div>
      <nav className="mb-4 flex items-center gap-1.5 text-[12.5px] muted" aria-label="Breadcrumb">
        <Link to="/explore" className="hover:text-brand-700">Explore events</Link>
        <Icon name="chevronRight" size={13} />
        <span className="truncate font-medium text-ink-700">{event.title}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* main column */}
        <div className="space-y-6 lg:col-span-2">
          <article className="card overflow-hidden">
            <EventCover category={event.category} title={event.title} size="lg" />
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-brand-50 text-brand-700">{event.category}</span>
                <EventStatusBadge status={event.status} />
                {event.organizer_name && (
                  <span className="ml-auto text-[12px] muted">Organized by {event.organizer_name}</span>
                )}
              </div>

              <h1 className="mt-3 text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{event.title}</h1>
              <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-ink-700">{event.description}</p>

              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <Meta icon="calendar" label="Starts" value={fmtDate(event.start_at)} />
                <Meta icon="clock" label="Ends" value={fmtDate(event.end_at)} />
                <Meta icon="pin" label="Venue" value={event.venue} />
                <Meta icon="clipboard" label="Registration window" value={`${fmtDate(event.registration_opens_at)} → ${fmtDate(event.registration_closes_at)}`} />
              </dl>
            </div>
          </article>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-bold">Announcements</h2>
              <span className="text-[12px] muted">{ann.length} total</span>
            </div>
            {ann.length === 0 ? (
              <p className="mt-3 rounded-xl bg-canvas px-4 py-6 text-center text-[13px] muted">
                No announcements yet. Registered students are notified the moment one is posted.
              </p>
            ) : (
              <ol className="mt-4 space-y-4 border-l border-line pl-5">
                {ann.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[25px] top-2 grid h-2.5 w-2.5 rounded-full bg-brand-600 ring-4 ring-surface" aria-hidden="true" />
                    <p className="text-[13.5px] font-semibold">{a.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed muted">{a.message}</p>
                    <time className="mt-1 block text-[11.5px] muted" dateTime={a.created_at}>{fmtDate(a.created_at)}</time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-20 lg:h-fit">
          <div className="card p-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-medium muted">Seats filled</p>
              <p className="text-[13px] font-bold tabular-nums">{confirmedCount} / {event.capacity}</p>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-canvas">
              <div className={`h-full rounded-full ${full ? 'bg-danger-500' : 'bg-brand-600'}`} style={{ width: `${Math.max(fillPct, 2)}%` }} />
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px]">
              <span className={full ? 'font-semibold text-danger-600' : 'font-semibold text-success-600'}>
                {full ? 'Event is full' : `${left} seats left`}
              </span>
              <span className="muted">{waitlisted} on waitlist</span>
            </div>

            <div className="mt-5">
              {!profile ? (
                <Link to="/login" className="btn-primary w-full">
                  <Icon name="lock" size={15} /> Sign in to register
                </Link>
              ) : (
                <button
                  className="btn-primary w-full"
                  disabled={busy || closed}
                  onClick={register}
                >
                  {busy ? 'Registering…' : closed ? `Registration ${event.status}` : full ? 'Join waitlist' : 'Register now'}
                </button>
              )}
              {!profile && <p className="mt-2 text-center text-[11.5px] muted">A free account is enough — no approval needed.</p>}
            </div>

            {result && (
              <div
                role="status"
                className={`mt-3 flex items-start gap-2 rounded-xl border px-3.5 py-3 text-[12.5px] font-medium ${
                  result.success
                    ? 'border-success-600/25 bg-success-50 text-success-700'
                    : 'border-danger-600/25 bg-danger-50 text-danger-700'
                }`}
              >
                <Icon name={result.success ? 'check' : 'alert'} size={14} className="mt-0.5 shrink-0" />
                <span>
                  {result.message}
                  {result.waitlist_position ? ` (position ${result.waitlist_position})` : ''}
                  {result.success && result.ticket_code && (
                    <Link to="/my-tickets" className="mt-1 block font-semibold underline">Open your ticket →</Link>
                  )}
                </span>
              </div>
            )}
            {err && (
              <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-danger-600/25 bg-danger-50 px-3.5 py-3 text-[12.5px] font-medium text-danger-700">
                <Icon name="alert" size={14} className="mt-0.5 shrink-0" /> {err}
              </p>
            )}

            {isOwner && (
              <Link to={`/organizer/events/${event.id}/participants`} className="btn-secondary btn-sm mt-3 w-full">
                Manage participants
              </Link>
            )}
          </div>

          <div className="card p-5">
            <h2 className="text-[14px] font-bold">How registration works</h2>
            <ol className="mt-3 space-y-3">
              {[
                'Register — your seat is confirmed or you join the waitlist atomically in Postgres.',
                'Confirmed students receive a unique QR ticket; waitlisted students do not.',
                'Cancel anytime; the oldest waitlisted student is promoted automatically.',
                'On event day the organizer scans your QR once to record attendance.',
              ].map((t, i) => (
                <li key={t} className="flex gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700">{i + 1}</span>
                  <span className="text-[12.5px] leading-relaxed muted">{t}</span>
                </li>
              ))}
            </ol>
            {profile && <p className="mt-4 border-t border-line pt-3 text-[11.5px] muted">Signed in as {profile.full_name}</p>}
          </div>
        </aside>
      </div>
    </div>
  )
}

function Meta({ icon, label, value }: { icon: 'calendar' | 'clock' | 'pin' | 'clipboard'; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-canvas text-ink-500">
        <Icon name={icon} size={15} />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</dt>
        <dd className="mt-0.5 text-[13px] font-medium leading-snug text-ink-700">{value}</dd>
      </div>
    </div>
  )
}
