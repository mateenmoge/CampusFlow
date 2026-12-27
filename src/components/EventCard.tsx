import { Link } from 'react-router-dom'
import { fmtDateShort, seatsLeft, type EventRow } from '../lib/types'

export default function EventCard({ e }: { e: EventRow }) {
  const left = seatsLeft(e)
  const full = left <= 0
  return (
    <Link to={`/events/${e.id}`} className="card p-5 hover:shadow-md transition flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-lg leading-snug">{e.title}</h3>
        <span className="badge bg-blue-50 text-blue-800">{e.category}</span>
      </div>
      <p className="text-sm text-slate-600 line-clamp-2">{e.description}</p>
      <div className="text-sm text-slate-600 space-y-1 mt-1">
        <div>📍 {e.venue} · {fmtDateShort(e.start_at)}</div>
        <div>👤 {e.organizer_name ?? 'Campus Club'}</div>
        <div className="flex items-center gap-2">
          <span className={`badge ${full ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
            {full ? 'Full — waitlist open' : `${left} seats left`}
          </span>
          <span className="text-xs text-slate-500">Capacity {e.capacity}</span>
        </div>
      </div>
    </Link>
  )
}
