import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { attachSeatCounts, fmtDate, seatsLeft, type Announcement, type EventRow, type RegisterResult } from '../lib/types'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import { EventStatusBadge } from '../components/ui/Badge'
import Icon from '../components/ui/Icon'

function NotFoundInline() {
  return (
    <div className="card mx-auto max-w-lg px-6 py-10 text-center">
      <p className="display text-[18px]">This event isn’t available</p>
      <p className="mt-2 text-[13px] leading-relaxed muted">It may be unpublished, cancelled, or not open to you.</p>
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
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]" role="status" aria-live="polite">
        <div className="space-y-3"><div className="skeleton h-7 w-2/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-5/6" /><div className="skeleton h-24 w-full" /></div>
        <div className="skeleton h-52" />
      </div>
    )
  }

  const left = seatsLeft(event)
  const confirmedCount = event.confirmed_count ?? 0
  const waitlisted = event.waitlisted_count ?? 0
  const full = left === 0
  const closed = event.status !== 'published'
  const isOwner = profile && event.organizer_id === profile.id

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* the entry itself */}
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-500">
            <span>{event.category}</span>
            <span aria-hidden="true">·</span>
            <EventStatusBadge status={event.status} />
            {event.organizer_name && (
              <>
                <span aria-hidden="true">·</span>
                <span>{event.organizer_name}</span>
              </>
            )}
          </div>

          <h1 className="display mt-2 text-[28px] leading-tight sm:text-[34px]">{event.title}</h1>

          <dl className="mt-5 grid gap-x-8 gap-y-3 border-y border-line py-4 sm:grid-cols-2">
            <Row label="Starts" value={fmtDate(event.start_at)} />
            <Row label="Ends" value={fmtDate(event.end_at)} />
            <Row label="Venue" value={event.venue} />
            <Row label="Registration" value={`${fmtDate(event.registration_opens_at)} — ${fmtDate(event.registration_closes_at)}`} />
          </dl>

          <p className="mt-5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink-700">{event.description}</p>

          <section className="mt-8">
            <div className="flex items-baseline justify-between border-b border-line pb-2">
              <h2 className="text-[14px] font-medium">Announcements</h2>
              <span className="figure text-[11px] text-ink-500">{ann.length}</span>
            </div>
            {ann.length === 0 ? (
              <p className="py-6 text-[13px] text-ink-500">
                Nothing posted yet. Registered students are notified the moment one is.
              </p>
            ) : (
              <ol className="divide-y divide-line">
                {ann.map((a) => (
                  <li key={a.id} className="py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[13px] font-medium">{a.title}</p>
                      <time className="figure text-[11px] text-ink-500" dateTime={a.created_at}>{fmtDate(a.created_at)}</time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-700">{a.message}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </article>

        {/* the ledger: seats, and the one action */}
        <aside className="lg:sticky lg:top-20 lg:h-fit">
          <div className="card p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] text-ink-500">Seats taken</p>
              <p className="figure text-[13px]">
                {confirmedCount}<span className="text-ink-400">/{event.capacity}</span>
              </p>
            </div>
            <div className="ledger mt-2">
              <div
                className={full ? 'ledger-fill ledger-fill-full' : 'ledger-fill'}
                style={{ width: `${Math.min(100, Math.max(2, Math.round((confirmedCount / event.capacity) * 100)))}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11.5px]">
              <span className={full ? 'text-brand-700' : 'text-ink-700'}>{full ? 'Full' : `${left} seats left`}</span>
              <span className="text-ink-500">{waitlisted} waiting</span>
            </div>

            <div className="mt-4">
              {!profile ? (
                <Link to="/login" className="btn-primary w-full">Log in to register</Link>
              ) : (
                <button className="btn-primary w-full" disabled={busy || closed} onClick={register}>
                  {busy ? 'Registering…' : closed ? `Registration ${event.status}` : full ? 'Join the waitlist' : 'Register'}
                </button>
              )}
              {!profile && <p className="mt-2 text-center text-[11.5px] text-ink-500">A student account is enough for a seat.</p>}
            </div>

            {result && (
              <div role="status" className={`mt-3 border-l-2 pl-2.5 text-[12px] leading-relaxed ${result.success ? 'border-l-success-600' : 'border-l-danger-600'}`}>
                <p className={result.success ? 'text-success-700' : 'text-danger-600'}>
                  {result.message}
                  {result.waitlist_position ? ` Position ${result.waitlist_position}.` : ''}
                </p>
                {result.success && result.ticket_code && (
                  <Link to="/my-tickets" className="mt-1 inline-flex items-center gap-1 font-medium text-ink-900 underline underline-offset-2">
                    Open the ticket <Icon name="arrowRight" size={12} />
                  </Link>
                )}
              </div>
            )}
            {err && (
              <p role="alert" className="mt-3 border-l-2 border-l-danger-600 pl-2.5 text-[12px] leading-relaxed text-danger-600">{err}</p>
            )}

            {isOwner && (
              <Link to={`/organizer/events/${event.id}/participants`} className="btn-secondary btn-sm mt-3 w-full">
                Manage participants
              </Link>
            )}
          </div>

          <div className="mt-4 px-1">
            <p className="text-[12px] text-ink-500">On the day</p>
            <ol className="mt-2 space-y-2">
              {[
                'Confirmed students show a QR code from My tickets.',
                'The organizer scans it once; the ticket is then spent.',
                'Waitlisted students hold no ticket until a seat frees up.',
              ].map((line, i) => (
                <li key={line} className="flex gap-2.5">
                  <span className="figure shrink-0 text-[11px] text-ink-400">{i + 1}</span>
                  <span className="text-[12px] leading-relaxed text-ink-700">{line}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-ink-900">{value}</dd>
    </div>
  )
}
