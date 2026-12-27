import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import EventCard from '../components/EventCard'
import { CATEGORIES, attachSeatCounts, type EventRow } from '../lib/types'

export default function Explore() {
  const [events, setEvents] = useState<EventRow[]>([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [from, setFrom] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('events').select('*').eq('status', 'published').order('start_at', { ascending: true })
      .then(async ({ data }) => { setEvents(await attachSeatCounts((data as EventRow[]) ?? [])); setLoading(false) })
  }, [])

  const filtered = events.filter(e =>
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
        <div className="flex items-end"><span className="text-sm text-slate-500">{filtered.length} events</span></div>
      </div>
      {loading ? <div className="mt-6 space-y-3"><div className="skeleton h-32" /><div className="skeleton h-32" /></div>
        : filtered.length === 0 ? <p className="mt-8 text-slate-500">No events match your filters.</p>
        : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">{filtered.map(e => <EventCard key={e.id} e={e} />)}</div>}
    </div>
  )
}
