import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import EventCard from '../components/EventCard'
import { attachSeatCounts, type EventRow } from '../lib/types'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'

export default function Landing() {
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function load() {
    setLoading(true); setError('')
    const { data, error } = await fetchWithRetry(() =>
      supabase.from('events').select('*').eq('status', 'published').order('start_at', { ascending: true }).limit(6))
    if (error) { setError(error.message); setLoading(false); return }
    setEvents(await attachSeatCounts((data as EventRow[]) ?? []))
    setLoading(false)
  }
  useEffect(() => { load() }, [])
  return (
    <div className="space-y-10">
      <section className="card p-8 md:p-12 bg-gradient-to-br from-blue-900 to-blue-700 text-white">
        <h1 className="text-3xl md:text-5xl font-black tracking-tight">One Campus. Every Event.<br />Zero Registration Chaos.</h1>
        <p className="mt-4 max-w-2xl text-blue-100">CampusFlow replaces WhatsApp announcements, Google Forms and spreadsheet seat-counting with one connected workflow — discover, register, get a QR ticket, get notified, and get attendance recorded.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/register" className="rounded-xl bg-white text-blue-900 font-bold px-5 py-3">Create free account</Link>
          <Link to="/explore" className="rounded-xl border border-white/40 px-5 py-3 font-semibold">Explore events</Link>
        </div>
      </section>
      <section>
        <h2 className="text-xl font-bold mb-4">Upcoming published events</h2>
        {loading ? <CardGridSkeleton count={3} />
          : error ? <ErrorState message={error} onRetry={load} />
          : events.length === 0 ? <p className="text-slate-500">No events yet. Organizers can create the first one.</p>
          : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{events.map(e => <EventCard key={e.id} e={e} />)}</div>}
      </section>
      <section className="grid md:grid-cols-3 gap-4">
        {[
          ['🎟️ QR tickets', 'Confirmed registrations get a unique backend-generated ticket code + QR. No valid ticket for waitlisted students.'],
          ['⏳ Fair waitlists', 'When a confirmed student cancels, the oldest waitlisted student is promoted atomically in Postgres — no overbooking.'],
          ['📢 Announcements', 'Organizers post event updates; registered students get in-app notifications with read/unread status.'],
        ].map(([t, d]) => (
          <div key={t} className="card p-5"><h3 className="font-bold">{t}</h3><p className="text-sm text-slate-600 mt-1">{d}</p></div>
        ))}
      </section>
    </div>
  )
}
