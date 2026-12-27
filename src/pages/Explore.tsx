import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import EventCard from '../components/EventCard'
import { CATEGORIES, attachSeatCounts, isUpcoming, type EventRow } from '../lib/types'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'
import { fetchWithRetry } from '../lib/retry'
import { PageHeader } from '../components/ui/Cards'
import Icon from '../components/ui/Icon'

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
    const nextParams = new URLSearchParams()
    if (next !== 'All') nextParams.set('category', next)
    setParams(nextParams, { replace: true })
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
        title="Discover events"
        description="Every published event on the register, with the seat count the database currently holds."
        actions={<Link to="/organizer/create" className="btn-secondary btn-sm">Create event</Link>}
      />

      <div className="mb-5 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <label className="sr-only" htmlFor="filter-search">Search events</label>
            <Icon name="search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              id="filter-search" type="search" className="input pl-9"
              placeholder="Title, venue or description"
              value={q} onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div>
            <label className="sr-only" htmlFor="filter-from">From date</label>
            <input id="filter-from" type="date" className="input sm:w-[160px]" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
        </div>

        <div className="-mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-1 scroll-area sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          <button onClick={() => pickCategory('All')} className={`chip ${cat === 'All' ? 'chip-active' : ''}`} aria-pressed={cat === 'All'}>
            All
          </button>
          {CATEGORIES.map((c) => (
            <button key={c} onClick={() => pickCategory(c)} className={`chip ${cat === c ? 'chip-active' : ''}`} aria-pressed={cat === c}>
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-2.5">
          <p className="text-[12px] text-ink-500" aria-live="polite">
            {loading ? 'Loading…' : `${filtered.length} ${filtered.length === 1 ? 'event' : 'events'}${cat !== 'All' ? ` in ${cat}` : ''}`}
          </p>
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-ink-700">
              <input type="checkbox" className="h-3.5 w-3.5 accent-[var(--color-ink-900)]" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
              Include past events
            </label>
            {hasFilters && (
              <button
                className="text-[12px] text-ink-500 underline underline-offset-2 hover:text-ink-900"
                onClick={() => { setQ(''); setFrom(''); setShowPast(false); pickCategory('All') }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <CardGridSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="display text-[17px]">Nothing matches those filters</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed muted">
            {showPast
              ? 'Try a different category or clear the search.'
              : 'Past events are hidden. Include them to see the archive.'}
          </p>
          <button className="btn-secondary btn-sm mt-5" onClick={() => { setQ(''); setFrom(''); pickCategory('All'); setShowPast(true) }}>
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <EventCard key={e.id} event={e} seats={{ confirmed: e.confirmed_count ?? 0, capacity: e.capacity }} />
          ))}
        </div>
      )}
    </div>
  )
}
