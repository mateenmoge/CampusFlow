import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import EventCard from '../components/EventCard'
import { CATEGORIES, attachSeatCounts, isUpcoming, type EventRow } from '../lib/types'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'

export default function Explore() {
  const [events, setEvents] = useState<EventRow[]>([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [from, setFrom] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showPast, setShowPast] = useState(false)

  async function load() {
    setLoading(true); setError('')
    // Transient failures (dropped wifi on campus) are retried with backoff before showing an error.
    const { data, error } = await fetchWithRetry(() =>
      supabase.from('events').select('*').eq('status', 'published').order('start_at', { ascending: true }))
    if (error) { setError(error.message); setLoading(false); return }
    setEvents(await attachSeatCounts((data as EventRow[]) ?? []))
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = events.filter(e =>
    (showPast || isUpcoming(e)) &&
    (cat === 'All' || e.category === cat) &&
    (!q || (e.title + e.description + e.venue).toLowerCase().includes(q.toLowerCase())) &&
    (!from || e.start_at.slice(0, 10) >= from)
  )

  return (
    <div>
      <h1 className="text-2xl font-bold">Explore Events</h1>
      <div className="card p-4 mt-4 grid md:grid-cols-4 gap-3">
        <div><label className="label" htmlFor="q">Search</label><input id="q" className="input" placeholder="Title, venue…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <div><label className="label" htmlFor="cat">Category</label>
          <select id="cat" className="input" value={cat} onChange={e => setCat(e.target.value)}>
            <option>All</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select></div>
        <div><label className="label" htmlFor="from">From date</label><input id="from" type="date" className="input" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div className="flex items-end justify-between gap-2">
          <span className="text-sm text-slate-500">{filtered.length} events</span>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 whitespace-nowrap">
            <input type="checkbox" checked={showPast} onChange={e => setShowPast(e.target.checked)} />
            Show past
          </label>
        </div>
      </div>
      {loading ? <div className="mt-6"><CardGridSkeleton /></div>
        : error ? <div className="mt-6"><ErrorState message={error} onRetry={load} /></div>
        : filtered.length === 0 ? (
          <div className="card mt-8 p-10 text-center">
            <p className="text-4xl">🔍</p>
            <p className="font-semibold mt-2">No events match your filters</p>
            <p className="text-sm text-slate-500 mt-1">
              Try clearing the search box or picking a different category.
              {!showPast && ' Past events are hidden — tick "Show past" to include them.'}
            </p>
            <button className="btn-secondary mt-4" onClick={() => { setQ(''); setCat('All'); setFrom('') }}>Clear filters</button>
          </div>
        )
        : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">{filtered.map(e => <EventCard key={e.id} e={e} />)}</div>}
    </div>
  )
}
