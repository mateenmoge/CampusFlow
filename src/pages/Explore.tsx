import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import EventCard from '../components/EventCard'
import { CATEGORIES, attachSeatCounts, isUpcoming, type EventRow } from '../lib/types'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import { PageHeader, EmptyState } from '../components/ui/Cards'
import { SearchBar } from '../components/ui/SearchBar'
import Icon from '../components/ui/Icon'
import { Link } from 'react-router-dom'

export default function Explore() {
  const [params, setParams] = useSearchParams()
  const [events, setEvents] = useState<EventRow[]>([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(() => {
    const fromUrl = params.get('category')
    return fromUrl && (CATEGORIES as readonly string[]).includes(fromUrl) ? fromUrl : 'All'
  })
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

  function pickCategory(next: string) {
    setCat(next)
    const params = new URLSearchParams()
    if (next !== 'All') params.set('category', next)
    setParams(params, { replace: true })
  }

  const filtered = useMemo(() => events.filter((e) =>
    (showPast || isUpcoming(e)) &&
    (cat === 'All' || e.category === cat) &&
    (!q || (e.title + e.description + e.venue).toLowerCase().includes(q.toLowerCase())) &&
    (!from || e.start_at.slice(0, 10) >= from)
  ), [events, showPast, cat, q, from])

  const hasFilters = Boolean(q || from || cat !== 'All' || showPast)

  return (
    <div>
      <PageHeader
        eyebrow="Discover"
        title="Explore events"
        description="Every published event on campus, with live seat counts straight from the database."
        actions={
          <Link to="/organizer/create" className="btn-secondary btn-sm">
            <Icon name="plus" size={15} /> Create event
          </Link>
        }
      />

      {/* filters */}
      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_180px_170px]">
          <SearchBar value={q} onChange={setQ} label="Search events" placeholder="Search by title, venue or description…" />
          <div>
            <label className="sr-only" htmlFor="filter-category">Category</label>
            <select id="filter-category" className="input py-2.5" value={cat} onChange={(e) => pickCategory(e.target.value)}>
              <option value="All">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="filter-from">From date</label>
            <input id="filter-from" type="date" className="input py-2.5" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => pickCategory('All')}
            className={`chip ${cat === 'All' ? 'chip-active' : ''}`}
            aria-pressed={cat === 'All'}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button key={c} onClick={() => pickCategory(c)} className={`chip ${cat === c ? 'chip-active' : ''}`} aria-pressed={cat === c}>
              {c}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-ink-600">
              <input type="checkbox" className="h-3.5 w-3.5 accent-[var(--color-brand-600)]" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
              Include past events
            </label>
            {hasFilters && (
              <button
                className="text-[12px] font-semibold text-brand-700 hover:underline"
                onClick={() => { setQ(''); setFrom(''); setShowPast(false); pickCategory('All') }}
              >
                Clear all
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 mb-3 text-[13px] muted" aria-live="polite">
        {loading ? 'Loading events…' : `${filtered.length} ${filtered.length === 1 ? 'event' : 'events'}${cat !== 'All' ? ` in ${cat}` : ''}`}
      </p>

      {loading ? (
        <CardGridSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="compass"
          title="No events match your filters"
          description={
            !showPast
              ? 'Try a different category or search term. Past events are hidden — include them to see the archive.'
              : 'Try clearing the search box or choosing a different category.'
          }
          action={
            <button className="btn-secondary" onClick={() => { setQ(''); setFrom(''); pickCategory('All'); setShowPast(true) }}>
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <EventCard
              key={e.id}
              event={e}
              seats={{ confirmed: e.confirmed_count ?? 0, capacity: e.capacity }}
              footer={
                <Link to={`/events/${e.id}`} className="btn-secondary btn-sm w-full">
                  View details <Icon name="arrowRight" size={14} />
                </Link>
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
