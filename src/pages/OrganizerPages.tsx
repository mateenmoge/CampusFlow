import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { CATEGORIES, attachSeatCounts, fmtDate, type Announcement, type EventRow, type Registration } from '../lib/types'
import { useToast } from '../components/Toast'
import { PageHeader, EmptyState, SectionHeading } from '../components/ui/Cards'
import { EventStatusBadge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/Modal'
import { FormField } from '../components/ui/Form'
import { SearchBar } from '../components/ui/SearchBar'
import DataTable, { type Column } from '../components/ui/DataTable'
import Icon from '../components/ui/Icon'

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */
export function OrganizerDashboard() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    supabase.from('events').select('*').eq('organizer_id', profile.id).order('created_at', { ascending: false })
      .then(async ({ data }) => {
        setEvents(await attachSeatCounts((data as EventRow[]) ?? []))
        setLoading(false)
      })
  }, [profile])

  const published = events.filter((e) => e.status === 'published')
  const drafts = events.filter((e) => e.status === 'draft')
  const seatsTaken = events.reduce((sum, e) => sum + (e.confirmed_count ?? 0), 0)
  const waitlisted = events.reduce((sum, e) => sum + (e.waitlisted_count ?? 0), 0)

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Occupancy and waitlist pressure across the events you run."
        actions={
          <>
            <Link to="/organizer/create" className="btn-primary btn-sm">Create event</Link>
            <Link to="/organizer/scanner" className="btn-secondary btn-sm">Scanner</Link>
          </>
        }
      />

      <div className="card mb-8 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {([
          ['Events', events.length],
          ['Published', published.length],
          ['Seats filled', seatsTaken],
          ['On waitlists', waitlisted],
        ] as const).map(([label, value]) => (
          <div key={label} className="border-b border-line px-4 py-3.5 last:border-b-0 sm:border-b-0 sm:last:border-b-0">
            <p className="text-[11.5px] text-ink-500">{label}</p>
            <p className="figure mt-1 text-[24px] leading-none">{value}</p>
          </div>
        ))}
      </div>

      <section>
        <SectionHeading
          title="Occupancy by event"
          note={drafts.length > 0 ? `${drafts.length} still in draft, hidden from students` : undefined}
          action={<Link to="/organizer/events" className="btn-ghost btn-sm">Manage all <Icon name="arrowRight" size={14} /></Link>}
        />
        {loading ? (
          <div className="divide-y divide-line border-y border-line">{[0, 1, 2].map((i) => <div key={i} className="skeleton my-3 h-10" />)}</div>
        ) : events.length === 0 ? (
          <div className="card">
            <EmptyState
              title="No events yet"
              description="Create one, publish it, and students can register immediately."
              action={<Link to="/organizer/create" className="btn-primary btn-sm">Create an event</Link>}
            />
          </div>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {events.map((e) => {
              const taken = e.confirmed_count ?? 0
              const pct = Math.min(100, Math.max(2, Math.round((taken / e.capacity) * 100)))
              const full = taken >= e.capacity
              return (
                <li key={e.id} className="py-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <Link to={`/organizer/events/${e.id}/participants`} className="truncate text-[13.5px] font-medium hover:underline hover:underline-offset-2">
                          {e.title}
                        </Link>
                        <EventStatusBadge status={e.status} />
                      </div>
                      <p className="mt-0.5 text-[12px] text-ink-500">{fmtDate(e.start_at)} · {e.venue}</p>
                    </div>

                    <div className="flex items-center gap-3 sm:w-[260px] sm:shrink-0">
                      <div className="ledger">
                        <div className={full ? 'ledger-fill ledger-fill-full' : 'ledger-fill'} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="figure shrink-0 text-[11.5px] text-ink-500">
                        {taken}/{e.capacity}
                      </span>
                      <span className="figure w-20 shrink-0 text-right text-[11.5px] text-ink-400">
                        {e.waitlisted_count ? `${e.waitlisted_count} waiting` : ''}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <Link to={`/organizer/events/${e.id}/participants`} className="text-[12px] text-ink-700 hover:text-ink-900">Participants</Link>
                      <Link to={`/organizer/events/${e.id}/edit`} className="text-[12px] text-ink-700 hover:text-ink-900">Edit</Link>
                      <Link to={`/events/${e.id}`} className="text-[12px] text-ink-500 hover:text-ink-900">Page</Link>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */
const emptyForm = {
  title: '', description: '', category: 'Technical', venue: '',
  start_at: '', end_at: '', registration_opens_at: '', registration_closes_at: '',
  capacity: 50, status: 'draft' as EventRow['status'],
}

export function CreateEvent() {
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [f, setF] = useState(emptyForm)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  function validate(): string {
    if (!f.title.trim()) return 'Title is required.'
    if (!f.description.trim()) return 'Description is required.'
    if (!f.venue.trim()) return 'Venue is required.'
    if (!f.start_at || !f.end_at) return 'Start and end times are required.'
    if (new Date(f.end_at) <= new Date(f.start_at)) return 'The event must end after it starts.'
    if (!f.registration_opens_at || !f.registration_closes_at) return 'Registration window is required.'
    if (new Date(f.registration_closes_at) <= new Date(f.registration_opens_at)) return 'Registration must close after it opens.'
    if (Number(f.capacity) < 1) return 'Capacity must be at least 1.'
    return ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr('')
    const problem = validate()
    if (problem) { setErr(problem); return }
    if (!profile) return
    setBusy(true)
    const { error } = await supabase.from('events').insert({ ...f, organizer_id: profile.id, capacity: Number(f.capacity) })
    setBusy(false)
    if (error) { setErr(error.message); toast.push(error.message, 'error') }
    else { toast.push(`Event “${f.title}” created.`, 'success'); navigate('/organizer/events') }
  }

  return (
    <div className="max-w-[860px]">
      <PageHeader
        title="Create event"
        description="Drafts stay hidden from students until you publish. Capacity is enforced by the database."
      />

      <form onSubmit={submit} className="space-y-5" noValidate>
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 border-b border-line pb-2 text-[14px] font-medium">Event details</h2>
          <div className="mt-4 space-y-4">
            <FormField label="Title" htmlFor="t">
              <input id="t" className="input" required placeholder="Hack the Campus — 24h build" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            </FormField>
            <FormField label="Description" hint="What happens, who should attend, what to bring." htmlFor="d">
              <textarea id="d" className="input" required rows={4} placeholder="Describe your event…" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Category" htmlFor="c">
                <select id="c" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </FormField>
              <FormField label="Venue" htmlFor="v">
                <input id="v" className="input" required placeholder="Main Auditorium" value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
              </FormField>
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 border-b border-line pb-2 text-[14px] font-medium">Schedule &amp; registration window</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FormField label="Event starts" htmlFor="s">
              <input id="s" type="datetime-local" className="input" required value={f.start_at} onChange={(e) => setF({ ...f, start_at: e.target.value })} />
            </FormField>
            <FormField label="Event ends" htmlFor="e2">
              <input id="e2" type="datetime-local" className="input" required value={f.end_at} onChange={(e) => setF({ ...f, end_at: e.target.value })} />
            </FormField>
            <FormField label="Registration opens" htmlFor="ro">
              <input id="ro" type="datetime-local" className="input" required value={f.registration_opens_at} onChange={(e) => setF({ ...f, registration_opens_at: e.target.value })} />
            </FormField>
            <FormField label="Registration closes" htmlFor="rc">
              <input id="rc" type="datetime-local" className="input" required value={f.registration_closes_at} onChange={(e) => setF({ ...f, registration_closes_at: e.target.value })} />
            </FormField>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 border-b border-line pb-2 text-[14px] font-medium">Capacity &amp; visibility</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FormField label="Capacity" hint="Registered students beyond this limit join the waitlist." htmlFor="cap">
              <input id="cap" type="number" min={1} className="input" required value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
            </FormField>
            <FormField label="Status" htmlFor="st">
              <select id="st" className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as EventRow['status'] })}>
                <option value="draft">Draft — hidden from students</option>
                <option value="published">Published — open for registration</option>
              </select>
            </FormField>
          </div>
        </section>

        {err && (
          <p role="alert" className="notice notice-danger">
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {err}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button>
          <Link to="/organizer/events" className="btn-secondary">Cancel</Link>
        </div>
      </form>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Manage events                                                       */
/* ------------------------------------------------------------------ */
export function ManageEvents() {
  const { profile } = useAuth()
  const toast = useToast()
  const [events, setEvents] = useState<EventRow[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('All')
  const [loading, setLoading] = useState(true)
  const [cancelTarget, setCancelTarget] = useState<EventRow | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!profile) return
    const query = profile.role === 'admin'
      ? supabase.from('events').select('*').order('created_at', { ascending: false })
      : supabase.from('events').select('*').eq('organizer_id', profile.id).order('created_at', { ascending: false })
    query.then(async ({ data }) => { setEvents(await attachSeatCounts((data as EventRow[]) ?? [])); setLoading(false) })
  }, [profile])

  async function setStatusFor(id: string, next: string) {
    setBusy(true)
    const { error } = await supabase.from('events').update({ status: next }).eq('id', id)
    setBusy(false)
    setCancelTarget(null)
    if (error) { toast.push(error.message, 'error'); return }
    setEvents(events.map((e) => (e.id === id ? { ...e, status: next as EventRow['status'] } : e)))
    toast.push(`Event marked ${next}.`, 'success')
  }

  const visible = events.filter((e) =>
    (status === 'All' || e.status === status) &&
    (!q || (e.title + e.venue + e.category).toLowerCase().includes(q.toLowerCase())))

  const columns: Column<EventRow>[] = [
    {
      key: 'title',
      header: 'Event',
      render: (e) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{e.title}</p>
          <p className="text-[12px] muted">{e.category} · {e.venue}</p>
        </div>
      ),
    },
    { key: 'date', header: 'Starts', hideBelow: 'sm', render: (e) => <span className="text-[12.5px]">{fmtDate(e.start_at)}</span> },
    { key: 'status', header: 'Status', render: (e) => <EventStatusBadge status={e.status} /> },
    {
      key: 'seats', header: 'Seats', hideBelow: 'md',
      render: (e) => (
        <span className="text-[12.5px] figure">
          {e.confirmed_count ?? 0}/{e.capacity}
          {e.waitlisted_count ? <span className="ml-1 text-warning-700">+{e.waitlisted_count} wl</span> : null}
        </span>
      ),
    },
    {
      key: 'actions', header: 'Actions',
      render: (e) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {e.status === 'draft' && <button className="btn-secondary btn-sm" onClick={() => setStatusFor(e.id, 'published')} disabled={busy}>Publish</button>}
          {e.status === 'published' && <button className="btn-secondary btn-sm" onClick={() => setStatusFor(e.id, 'completed')} disabled={busy}>Complete</button>}
          {e.status !== 'cancelled' && <button className="btn-danger btn-sm" onClick={() => setCancelTarget(e)}>Cancel</button>}
          <Link className="btn-ghost btn-sm" to={`/organizer/events/${e.id}/participants`}>Participants</Link>
          <Link className="btn-ghost btn-sm" to={`/organizer/events/${e.id}/edit`}>Edit</Link>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="My events"
        description="Publish drafts, close registration and jump into participant management."
        actions={<Link to="/organizer/create" className="btn-primary btn-sm"><Icon name="plus" size={15} /> Create event</Link>}
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_190px]">
        <SearchBar value={q} onChange={setQ} label="Search events" placeholder="Search by title, venue or category…" />
        <div>
          <label className="sr-only" htmlFor="status-filter">Status</label>
          <select id="status-filter" className="input py-2.5" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['All', 'draft', 'published', 'completed', 'cancelled'].map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : (
          <DataTable
            columns={columns}
            rows={visible}
            empty={<EmptyState icon="calendar" title={events.length === 0 ? 'No events yet' : 'No events match your filters'} description={events.length === 0 ? 'Create your first event to get started.' : 'Try a different search term or status.'} action={<Link to="/organizer/create" className="btn-primary btn-sm">Create event</Link>} />}
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this event?"
        description="Students will no longer be able to register and the event page is marked cancelled. This cannot be undone from here."
        confirmLabel="Cancel event"
        busy={busy}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && setStatusFor(cancelTarget.id, 'cancelled')}
      >
        {cancelTarget && (
          <div className="well p-3.5">
            <p className="text-[13px] font-medium">{cancelTarget.title}</p>
            <p className="mt-0.5 text-[12px] muted">{cancelTarget.confirmed_count ?? 0} confirmed · {cancelTarget.waitlisted_count ?? 0} waitlisted</p>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Edit                                                                */
/* ------------------------------------------------------------------ */
export function EditEvent() {
  const { id } = useParams()
  const toast = useToast()
  const [f, setF] = useState<EventRow | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (id) supabase.from('events').select('*').eq('id', id).single().then(({ data }) => setF(data as EventRow))
  }, [id])

  if (!f) return <div className="skeleton h-64" />

  async function save() {
    if (!f) return
    if (!f.title.trim()) { setErr('Title is required.'); return }
    if (Number(f.capacity) < 1) { setErr('Capacity must be at least 1.'); return }
    setErr(''); setBusy(true)
    const { error } = await supabase.from('events').update({
      title: f.title, description: f.description, category: f.category, venue: f.venue, capacity: f.capacity, status: f.status,
    }).eq('id', f.id)
    setBusy(false)
    if (error) { setErr(error.message); toast.push(error.message, 'error'); return }
    toast.push('Event updated.', 'success')
  }

  return (
    <div className="max-w-[860px]">
      <PageHeader
        title="Edit event"
        actions={<Link to={`/organizer/events/${f.id}/participants`} className="btn-secondary btn-sm">Participants</Link>}
      />

      <div className="card mb-5 flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-[14px] font-medium">{f.title}</p>
            <EventStatusBadge status={f.status} />
          </div>
          <p className="mt-1 text-[12px] muted">{fmtDate(f.start_at)} · {f.venue}</p>
          <p className="mt-0.5 text-[12px] muted">Schedule and registration window are fixed after creation.</p>
        </div>
        <Link to={`/events/${f.id}`} className="btn-ghost btn-sm sm:ml-auto">Public page <Icon name="arrowRight" size={13} /></Link>
      </div>

      <div className="card p-5 sm:p-6">
        <div className="space-y-4">
          <FormField label="Title" htmlFor="t">
            <input id="t" className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </FormField>
          <FormField label="Description" htmlFor="d">
            <textarea id="d" className="input" rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" htmlFor="c">
              <select id="c" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </FormField>
            <FormField label="Venue" htmlFor="v">
              <input id="v" className="input" value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
            </FormField>
            <FormField label="Capacity" hint="Lowering below the confirmed count will not cancel existing registrations." htmlFor="cap">
              <input id="cap" type="number" min={1} className="input" value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
            </FormField>
            <FormField label="Status" htmlFor="st">
              <select id="st" className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as EventRow['status'] })}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </FormField>
          </div>
        </div>

        {err && (
          <p role="alert" className="notice notice-danger mt-4">
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {err}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          <Link to="/organizer/events" className="btn-secondary">Back to events</Link>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Participants + announcements                                        */
/* ------------------------------------------------------------------ */
type ParticipantTab = 'confirmed' | 'waitlisted' | 'attended'

export function Participants() {
  const { id } = useParams()
  const toast = useToast()
  const { profile } = useAuth()
  const [regs, setRegs] = useState<Registration[]>([])
  const [event, setEvent] = useState<EventRow | null>(null)
  const [tab, setTab] = useState<ParticipantTab>('confirmed')
  const [q, setQ] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [announcing, setAnnouncing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  async function load() {
    if (!id) return
    const [regRes, evRes] = await Promise.all([
      supabase.rpc('get_event_participants', { p_event_id: id }),
      supabase.from('events').select('*').eq('id', id).single(),
    ])
    if (regRes.error || evRes.error) {
      setLoadError(regRes.error?.message ?? evRes.error?.message ?? 'Participants could not be loaded.')
      setRegs([])
      setEvent(null)
    } else {
      setLoadError('')
      setRegs((regRes.data as Registration[] | null) ?? [])
      setEvent((evRes.data as EventRow) ?? null)
    }
    setLoading(false)
  }
  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id])

  const shown = useMemo(() => regs
    .filter((r) => r.status === tab)
    .filter((r) => !q || `${r.user_name ?? ''} ${r.user_email ?? ''} ${r.ticket_code ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    [regs, tab, q])

  function exportCsv() {
    const rows = [['name', 'email', 'status', 'ticket_code', 'checked_in_at'], ...shown.map((r) => [r.user_name ?? '', r.user_email ?? '', r.status, r.ticket_code ?? '', r.checked_in_at ?? ''])]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `participants-${id}.csv`; a.click()
  }

  async function announce(e: FormEvent) {
    e.preventDefault()
    if (!id || !profile) return
    setError(''); setAnnouncing(true)
    // Server-side RPC inserts the announcement and fans out notifications atomically.
    const { data, error } = await supabase.rpc('publish_announcement', { p_event_id: id, p_title: title, p_message: message })
    setAnnouncing(false)
    if (error) { setError(error.message); setMsg(''); return }
    const res = data as { success: boolean; message: string }
    setMsg(res.message)
    toast.push(res.message, res.success ? 'success' : 'error')
    if (res.success) { setTitle(''); setMessage('') }
    load()
  }

  async function markNoShow(registrationId: string) {
    setBusy(true)
    const { data, error } = await supabase.rpc('mark_no_show', { p_registration_id: registrationId })
    setBusy(false)
    setMsg(error ? error.message : (data as { message: string }).message)
    load()
  }

  const columns: Column<Registration>[] = [
    {
      key: 'name', header: 'Participant',
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.user_name ?? '—'}</p>
          <p className="truncate text-[12px] muted">{r.user_email ?? ''}</p>
        </div>
      ),
    },
    { key: 'ticket', header: 'Ticket', hideBelow: 'sm', render: (r) => <code className="figure text-[11.5px]">{r.ticket_code ?? '—'}</code> },
    { key: 'registered', header: 'Registered', hideBelow: 'md', render: (r) => <span className="text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'state', header: 'Check-in',
      render: (r) => (r.checked_in_at ? <span className="text-[12px] text-success-700">{fmtDate(r.checked_in_at)}</span> : <span className="text-[12px] muted">Not yet</span>),
    },
    {
      key: 'action', header: 'Action',
      render: (r) => (r.status === 'confirmed'
        ? <button className="text-[12px] font-medium text-danger-700 hover:underline" onClick={() => markNoShow(r.id)} disabled={busy}>Mark no-show</button>
        : <span className="text-[12px] muted">—</span>),
    },
  ]

  const counts: Record<ParticipantTab, number> = {
    confirmed: regs.filter((r) => r.status === 'confirmed').length,
    waitlisted: regs.filter((r) => r.status === 'waitlisted').length,
    attended: regs.filter((r) => r.status === 'attended').length,
  }

  return (
    <div>
      <PageHeader
        title="Participants & waitlist"
        description={event ? `${event.title} · ${fmtDate(event.start_at)} · ${event.venue} · capacity ${event.capacity}` : undefined}
        actions={<Link to={`/organizer/events/${id}/edit`} className="btn-secondary btn-sm">Edit event</Link>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['confirmed', 'waitlisted', 'attended'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`chip ${tab === t ? 'chip-active' : ''}`} aria-pressed={tab === t}>
            {t.charAt(0).toUpperCase() + t.slice(1)} <span className="figure text-[11px] opacity-60">{counts[t]}</span>
          </button>
        ))}
        <div className="ml-auto flex flex-wrap gap-2">
          <SearchBar value={q} onChange={setQ} label="Search participants" placeholder="Name, email or ticket…" className="w-full sm:w-64" />
          <button className="btn-secondary btn-sm" onClick={exportCsv} disabled={shown.length === 0}>
            <Icon name="download" size={14} /> Export CSV
          </button>
        </div>
      </div>

      {loadError && <p role="alert" className="notice notice-danger mb-4">{loadError}</p>}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : (
          <DataTable
            columns={columns}
            rows={shown}
            empty={
              <EmptyState
                icon="users"
                title={`No ${tab} participants`}
                description={tab === 'waitlisted' ? 'Nobody is waiting for a seat right now.' : 'This list fills up as students register.'}
              />
            }
          />
        )}
      </div>

      {msg && (
        <p role="status" className="notice mt-4 text-ink-700">{msg}</p>
      )}

      <form onSubmit={announce} className="card mt-6 p-5 sm:p-6">
        <h2 className="text-[15px] font-medium">Send announcement</h2>
        <p className="mt-0.5 text-[12.5px] muted">Every registered student is notified in-app immediately.</p>
        <div className="mt-4 space-y-4">
          <FormField label="Title" htmlFor="at">
            <input id="at" className="input" required placeholder="Venue changed to Auditorium 2" value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <FormField label="Message" htmlFor="am">
            <textarea id="am" className="input" required rows={3} placeholder="Details students need to know…" value={message} onChange={(e) => setMessage(e.target.value)} />
          </FormField>
        </div>
        {error && (
          <p role="alert" className="notice notice-danger mt-3">
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        <button className="btn-primary mt-4" disabled={announcing}>{announcing ? 'Publishing…' : 'Publish announcement'}</button>
      </form>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Announcements (standalone, event picker)                            */
/* ------------------------------------------------------------------ */
export function Announcements() {
  const { profile } = useAuth()
  const toast = useToast()
  const [events, setEvents] = useState<EventRow[]>([])
  const [eventId, setEventId] = useState('')
  const [items, setItems] = useState<Announcement[]>([])
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!profile) return
    const query = profile.role === 'admin'
      ? supabase.from('events').select('*').order('created_at', { ascending: false })
      : supabase.from('events').select('*').eq('organizer_id', profile.id).order('created_at', { ascending: false })
    query.then(({ data }) => {
      const rows = (data as EventRow[]) ?? []
      setEvents(rows)
      if (rows.length > 0) setEventId(rows[0].id)
    })
  }, [profile])

  useEffect(() => {
    if (!eventId) { setItems([]); return }
    supabase.from('event_announcements').select('*').eq('event_id', eventId).order('created_at', { ascending: false })
      .then(({ data }) => setItems((data as Announcement[]) ?? []))
  }, [eventId])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!eventId) return
    setErr(''); setBusy(true)
    const { data, error } = await supabase.rpc('publish_announcement', { p_event_id: eventId, p_title: title, p_message: message })
    setBusy(false)
    if (error) { setErr(error.message); return }
    const res = data as { success: boolean; message: string }
    toast.push(res.message, res.success ? 'success' : 'error')
    if (!res.success) { setErr(res.message); return }
    setTitle(''); setMessage('')
    const { data: refreshed } = await supabase.from('event_announcements').select('*').eq('event_id', eventId).order('created_at', { ascending: false })
    setItems((refreshed as Announcement[]) ?? [])
  }

  return (
    <div className="max-w-[860px]">
      <PageHeader
        title="Announcements"
        description="Broadcast updates to everyone registered for an event. Notifications are delivered live."
      />

      {events.length === 0 ? (
        <EmptyState icon="megaphone" title="No events to announce" description="Create an event first, then post updates to its registered students."
          action={<Link to="/organizer/create" className="btn-primary btn-sm">Create event</Link>} />
      ) : (
        <>
          <div className="card mb-5 p-5">
            <FormField label="Event" htmlFor="ann-event">
              <select id="ann-event" className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
              </select>
            </FormField>

            <form onSubmit={submit} className="mt-4 space-y-4">
              <FormField label="Title" htmlFor="ann-title">
                <input id="ann-title" className="input" required placeholder="Reporting time is 9:00 AM" value={title} onChange={(e) => setTitle(e.target.value)} />
              </FormField>
              <FormField label="Message" htmlFor="ann-message">
                <textarea id="ann-message" className="input" required rows={3} placeholder="What changed, and what students must do." value={message} onChange={(e) => setMessage(e.target.value)} />
              </FormField>
              {err && (
                <p role="alert" className="notice notice-danger">
                  <Icon name="alert" size={15} className="mt-0.5 shrink-0" /> {err}
                </p>
              )}
              <button className="btn-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish announcement'}</button>
            </form>
          </div>

          <SectionHeading title="Published announcements" />
          {items.length === 0 ? (
            <EmptyState icon="megaphone" title="Nothing published for this event yet" description="Your first announcement will appear here and notify every registered student." />
          ) : (
            <ol className="card divide-y divide-line overflow-hidden">
              {items.map((a) => (
                <li key={a.id} className="p-4">
                  <p className="text-[13.5px] font-medium">{a.title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed muted">{a.message}</p>
                  <time className="mt-1.5 block text-[11.5px] muted" dateTime={a.created_at}>{fmtDate(a.created_at)}</time>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Scanner                                                             */
/* ------------------------------------------------------------------ */
type ScanState = { tone: 'success' | 'danger' | 'idle'; message: string }

export function Scanner() {
  const [eventId, setEventId] = useState('')
  const [events, setEvents] = useState<EventRow[]>([])
  const [code, setCode] = useState('')
  const [state, setState] = useState<ScanState>({ tone: 'idle', message: '' })
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const { profile } = useAuth()

  useEffect(() => {
    if (!profile) return
    const q = profile.role === 'admin'
      ? supabase.from('events').select('*').eq('status', 'published')
      : supabase.from('events').select('*').eq('organizer_id', profile.id).eq('status', 'published')
    q.then(async ({ data }) => setEvents(await attachSeatCounts((data as EventRow[]) ?? [])))
  }, [profile])

  async function checkIn(ticket: string) {
    if (!eventId) { setState({ tone: 'danger', message: 'Select an event first.' }); return }
    if (!ticket.trim()) { setState({ tone: 'danger', message: 'Enter or scan a ticket code.' }); return }
    setBusy(true)
    const { data, error } = await supabase.rpc('check_in_registration', { p_event_id: eventId, p_ticket_code: ticket.trim() })
    setBusy(false)
    if (error) { setState({ tone: 'danger', message: error.message }); return }
    const res = data as { success?: boolean; message?: string }
    setState({ tone: res.success ? 'success' : 'danger', message: res.message ?? 'Done.' })
    if (res.success) setCode('')
  }

  async function startScan() {
    setState({ tone: 'idle', message: '' })
    setScanning(true)
    const scanner = new Html5Qrcode('qr-reader')
    try {
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 250 }, async (decoded) => {
        await checkIn(decoded)
        await scanner.stop().catch(() => {})
        setScanning(false)
      }, () => {})
    } catch {
      setState({ tone: 'danger', message: 'Camera unavailable. Allow camera access, or use manual code entry below.' })
      setScanning(false)
    }
  }

  const selected = events.find((e) => e.id === eventId)

  return (
    <div className="max-w-[900px]">
      <PageHeader
        title="QR scanner"
        description="Scan a student’s ticket or type the code. Each ticket admits exactly once."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <FormField label="Event" htmlFor="ev">
            <select id="ev" className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">Select event…</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          </FormField>

          {selected && (
            <p className="mt-2.5 flex items-center gap-1.5 text-[12px] muted">
              <Icon name="users" size={13} /> {selected.confirmed_count ?? 0}/{selected.capacity} confirmed · {selected.waitlisted_count ?? 0} waitlisted
            </p>
          )}

          <div className="relative mt-4 overflow-hidden rounded-md border border-line bg-sunk">
            <div id="qr-reader" className={scanning ? 'w-full' : 'h-0'} />
            {!scanning && (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-10 text-center">
                <span className="grid h-12 w-12 place-items-center rounded border border-dashed border-line-strong bg-surface text-ink-400">
                  <Icon name="scan" size={22} />
                </span>
                <p className="text-[12.5px] font-medium text-ink-700">Camera preview appears here</p>
                <p className="max-w-[16rem] text-[11.5px] leading-relaxed muted">
                  Browser permission is requested when you start the scan. If the camera is blocked, manual entry still works.
                </p>
              </div>
            )}
          </div>

          <button className="btn-primary mt-3 w-full" onClick={startScan} disabled={scanning || !eventId}>
            <Icon name="scan" size={16} /> {scanning ? 'Scanning…' : 'Start camera scan'}
          </button>
          {!eventId && <p className="mt-2 text-center text-[11.5px] muted">Select an event to enable scanning.</p>}
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <h2 className="text-[14px] font-medium">Manual code entry</h2>
            <p className="mt-0.5 text-[12px] muted">Fallback for cracked screens, bad light or no camera.</p>
            <form
              className="mt-3 flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => { e.preventDefault(); checkIn(code) }}
            >
              <label className="sr-only" htmlFor="code">Ticket code</label>
              <input
                id="code" className="input figure uppercase" placeholder="CF-XXXXXXXXXXXX" value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button className="btn-secondary" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
            </form>
          </div>

          {state.message && (
            <div
              role="status"
              className={`card flex flex-col gap-3 border-l-2 p-4 sm:flex-row sm:items-center ${
                state.tone === 'success' ? 'border-l-success-600' : state.tone === 'danger' ? 'border-l-danger-600' : 'border-l-ink-400'
              }`}
            >
              {state.tone === 'success' && <span className="stamp stamp-admitted">Admitted</span>}
              {state.tone === 'danger' && <span className="stamp stamp-refused">Refused</span>}
              <div className="min-w-0">
                <p className="text-[13px] font-medium">
                  {state.tone === 'success' ? 'Attendance written to the register' : state.tone === 'danger' ? 'Check-in refused' : 'Result'}
                </p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-700">{state.message}</p>
              </div>
            </div>
          )}

          <div className="card p-5">
            <h2 className="text-[14px] font-medium">Rules at the desk</h2>
            <ul className="mt-2.5 space-y-2">
              {[
                'Only this event’s organizer or an admin can check tickets in.',
                'A ticket can be used once — a second scan is rejected.',
                'Waitlisted students have no ticket and cannot be checked in.',
                'Every check-in is written to the audit log.',
              ].map((t) => (
                <li key={t} className="flex gap-2 text-[12.5px] leading-relaxed muted">
                  <Icon name="check" size={13} className="mt-0.5 shrink-0 text-success-700" /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
