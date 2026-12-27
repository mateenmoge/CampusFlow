import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { attachSeatCounts, fmtDate, seatsLeft, type Announcement, type EventRow, type RegisterResult } from '../lib/types'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import { Link } from 'react-router-dom'

function NotFoundInline() {
  return (
    <div className="card p-8 text-center max-w-lg mx-auto">
      <p className="text-3xl">🫥</p>
      <h1 className="text-lg font-bold mt-2">This event isn’t available</h1>
      <p className="text-sm text-slate-600 mt-1">It may be unpublished, cancelled, or not open to you.</p>
      <Link to="/explore" className="btn-primary mt-4">Browse events</Link>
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
  useEffect(() => { load() }, [id])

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
  if (loading || !event) return <div className="skeleton h-64" />
  const left = seatsLeft(event)
  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="card p-6">
          <div className="flex flex-wrap gap-2 items-center"><span className="badge bg-blue-50 text-blue-800">{event.category}</span><span className="badge bg-slate-100">{event.status}</span></div>
          <h1 className="text-3xl font-black mt-3">{event.title}</h1>
          <p className="mt-3 text-slate-700 whitespace-pre-wrap">{event.description}</p>
          <dl className="mt-5 grid sm:grid-cols-2 gap-3 text-sm">
            <div><dt className="font-semibold">Venue</dt><dd>{event.venue}</dd></div>
            <div><dt className="font-semibold">Event date</dt><dd>{fmtDate(event.start_at)} → {fmtDate(event.end_at)}</dd></div>
            <div><dt className="font-semibold">Registration window</dt><dd>{fmtDate(event.registration_opens_at)} → {fmtDate(event.registration_closes_at)}</dd></div>
            <div><dt className="font-semibold">Capacity</dt><dd>{event.capacity} total · {left} seats left</dd></div>
          </dl>
          <div className="mt-6">
            <button className="btn-primary" disabled={busy || event.status !== 'published'} onClick={register}>
              {busy ? 'Registering…' : left > 0 ? 'Register now' : 'Join waitlist'}
            </button>
            {result && <p className={`mt-3 text-sm font-semibold ${result.success ? 'text-emerald-700' : 'text-red-600'}`}>{result.message}{result.waitlist_position ? ` (position ${result.waitlist_position})` : ''}</p>}
            {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
            <p className="text-xs text-slate-500 mt-2">Share this page link in WhatsApp groups — registration happens here, not in chat.</p>
          </div>
        </div>
        <div className="card p-6">
          <h2 className="font-bold text-lg">Announcements</h2>
          {ann.length === 0 ? <p className="text-sm text-slate-500 mt-2">No announcements yet.</p> : ann.map(a => (
            <div key={a.id} className="border-t mt-3 pt-3"><p className="font-semibold">{a.title}</p><p className="text-sm text-slate-600">{a.message}</p><p className="text-xs text-slate-500">{fmtDate(a.created_at)}</p></div>
          ))}
        </div>
      </div>
      <aside className="card p-6 h-fit">
        <h2 className="font-bold">How it works</h2>
        <ol className="list-decimal ml-5 mt-2 text-sm text-slate-600 space-y-1">
          <li>Register — seat confirmed or waitlisted atomically in Postgres.</li>
          <li>Confirmed students get a QR ticket.</li>
          <li>Cancel anytime; the oldest waitlisted student is promoted automatically.</li>
          <li>On event day, the organizer scans your QR to mark attendance.</li>
        </ol>
        {profile?.role === 'student' && <p className="text-xs mt-4 text-slate-500">Logged in as {profile.full_name}</p>}
      </aside>
    </div>
  )
}
