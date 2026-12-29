import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import EventCard from '../components/EventCard'
import { attachSeatCounts, normalizeRegistrations } from '../lib/types'
import { useToast } from '../components/Toast'
import { fmtDate, fmtDateShort, type EventRow, type Notification, type Registration } from '../lib/types'
import { PageHeader, SectionHeading, EmptyState } from '../components/ui/Cards'
import { RegistrationStatusBadge, RoleBadge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/Modal'
import Icon from '../components/ui/Icon'
import { FormField } from '../components/ui/Form'
import QRCodeDisplay from '../components/ui/QRCodeDisplay'
import { CardGridSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */
export function Dashboard() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  const [regs, setRegs] = useState<Registration[]>([])
  const [notifs, setNotifs] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setError(''); setLoading(true)
    const { data, error } = await supabase.from('events').select('*').eq('status', 'published').order('start_at').limit(4)
    if (error) { setError(error.message); setLoading(false); return }
    setEvents(await attachSeatCounts((data as EventRow[]) ?? []))
    if (profile) {
      const [regRes, notifRes, unreadRes] = await Promise.all([
        supabase.from('event_registrations').select('*, events(*)').eq('user_id', profile.id).order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(4),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', profile.id).is('read_at', null),
      ])
      setRegs(normalizeRegistrations((regRes.data as Registration[]) ?? []))
      setNotifs((notifRes.data as Notification[]) ?? [])
      setUnread(unreadRes.count ?? 0)
    }
    setLoading(false)
  }
  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile])

  const confirmed = regs.filter((r) => r.status === 'confirmed' || r.status === 'attended')
  const waitlisted = regs.filter((r) => r.status === 'waitlisted')
  const upcoming = useMemo(
    () => regs
      .filter((r) => (r.status === 'confirmed' || r.status === 'waitlisted') && r.event && new Date(r.event.start_at) >= new Date())
      .sort((a, b) => new Date(a.event!.start_at).getTime() - new Date(b.event!.start_at).getTime()),
    [regs],
  )

  const figures = [
    ['Confirmed seats', confirmed.length],
    ['On waitlists', waitlisted.length],
    ['Tickets held', confirmed.filter((r) => r.ticket_code).length],
    ['Unread notices', unread],
  ] as const

  return (
    <div>
      <PageHeader
        title="Overview"
        description={`${profile?.full_name ?? 'Student'} · ${upcoming.length > 0 ? `next event ${upcoming[0].event ? fmtDateShort(upcoming[0].event.start_at) : ''}` : 'nothing scheduled yet'}`}
        actions={
          <>
            <Link to="/explore" className="btn-primary btn-sm">Browse events</Link>
            <Link to="/my-tickets" className="btn-secondary btn-sm">My tickets</Link>
          </>
        }
      />

      {/* four figures, one row, divided by hairlines. No icons, no sparklines. */}
      <div className="card mb-8 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {figures.map(([label, value]) => (
          <div key={label} className="border-b border-line px-4 py-3.5 last:border-b-0 sm:border-b-0 sm:last:border-b-0">
            <p className="text-[11.5px] text-ink-500">{label}</p>
            <p className="figure mt-1 text-[24px] leading-none">{value}</p>
          </div>
        ))}
      </div>

      <section className="mb-8">
        <SectionHeading
          title="Next on your register"
          action={<Link to="/my-registrations" className="btn-ghost btn-sm">All registrations <Icon name="arrowRight" size={14} /></Link>}
        />
        {loading ? (
          <div className="skeleton h-16" />
        ) : upcoming.length === 0 ? (
          <p className="border-y border-line py-6 text-[13px] text-ink-500">
            No upcoming registrations. <Link to="/explore" className="link">Browse what is on</Link>.
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {upcoming.slice(0, 4).map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-baseline gap-3">
                  <span className="figure w-20 shrink-0 text-[11.5px] text-ink-500">
                    {r.event ? fmtDateShort(r.event.start_at) : '—'}
                  </span>
                  <div className="min-w-0">
                    <Link to={`/events/${r.event_id}`} className="block truncate text-[13.5px] font-medium hover:underline hover:underline-offset-2">
                      {r.event?.title ?? 'Event'}
                    </Link>
                    <p className="mt-0.5 truncate text-[12px] text-ink-500">{r.event?.venue}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3 pl-23 sm:pl-0">
                  <RegistrationStatusBadge status={r.status} />
                  {r.status === 'confirmed' && (
                    <Link to="/my-tickets" className="text-[12px] text-ink-700 hover:text-ink-900">Ticket</Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-8">
        <SectionHeading title="Open for registration" action={<Link to="/explore" className="btn-ghost btn-sm">See all <Icon name="arrowRight" size={14} /></Link>} />
        {loading ? <CardGridSkeleton count={4} />
          : error ? <ErrorState message={error} onRetry={load} />
          : events.length === 0 ? <p className="border-y border-line py-6 text-[13px] text-ink-500">No published events yet.</p>
          : (
            <div className="grid gap-4 sm:grid-cols-2">
              {events.slice(0, 4).map((e) => (
                <EventCard key={e.id} event={e} seats={{ confirmed: e.confirmed_count ?? 0, capacity: e.capacity }} />
              ))}
            </div>
          )}
      </section>

      <section>
        <SectionHeading title="Recent notices" action={<Link to="/notifications" className="btn-ghost btn-sm">All <Icon name="arrowRight" size={14} /></Link>} />
        {notifs.length === 0 ? (
          <p className="border-y border-line py-6 text-[13px] text-ink-500">No notices yet.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {notifs.map((n) => (
              <li key={n.id} className="flex items-baseline justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className={`truncate text-[13px] ${n.read_at ? 'text-ink-700' : 'font-medium text-ink-900'}`}>{n.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[12px] text-ink-500">{n.message}</p>
                </div>
                <time className="figure shrink-0 text-[11px] text-ink-400" dateTime={n.created_at}>{fmtDateShort(n.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Registrations                                                       */
/* ------------------------------------------------------------------ */
const REG_FILTERS = ['All', 'Confirmed', 'Waitlisted', 'Attended', 'Cancelled'] as const
type RegFilter = (typeof REG_FILTERS)[number]

export function MyRegistrations() {
  const { profile } = useAuth()
  const toast = useToast()
  const [regs, setRegs] = useState<Registration[]>([])
  const [filter, setFilter] = useState<RegFilter>('All')
  const [pending, setPending] = useState<Registration | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  async function load() {
    if (!profile) return
    const { data } = await supabase.from('event_registrations').select('*, events(*)').eq('user_id', profile.id).order('created_at', { ascending: false })
    setRegs(normalizeRegistrations((data as Registration[]) ?? []))
    setLoading(false)
  }
  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile])

  async function cancel(id: string) {
    setBusy(true)
    const { data, error } = await supabase.rpc('cancel_event_registration', { p_registration_id: id })
    setBusy(false)
    setPending(null)
    const message = error ? error.message : (data as { message?: string })?.message ?? 'Cancelled.'
    toast.push(message, error ? 'error' : 'success')
    load()
  }

  const counts = {
    All: regs.length,
    Confirmed: regs.filter((r) => r.status === 'confirmed').length,
    Waitlisted: regs.filter((r) => r.status === 'waitlisted').length,
    Attended: regs.filter((r) => r.status === 'attended').length,
    Cancelled: regs.filter((r) => r.status === 'cancelled' || r.status === 'no_show').length,
  }
  const visible = filter === 'All'
    ? regs
    : regs.filter((r) => (filter === 'Cancelled' ? r.status === 'cancelled' || r.status === 'no_show' : r.status === filter.toLowerCase()))

  return (
    <div>
      <PageHeader
        title="My registrations"
        description="Confirmed seats, waitlist places and past attendance, in one list."
        actions={<Link to="/explore" className="btn-secondary btn-sm">Find events</Link>}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {REG_FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`chip ${filter === f ? 'chip-active' : ''}`} aria-pressed={filter === f}>
            {f} <span className="figure text-[11px] opacity-60">{counts[f]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card divide-y divide-line">{[0, 1, 2].map((i) => <div key={i} className="skeleton m-4 h-10" />)}</div>
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            title={filter === 'All' ? 'No registrations yet' : `No ${filter.toLowerCase()} registrations`}
            description={filter === 'All' ? 'Register for an event and it appears here with its live status.' : 'Try a different filter.'}
            action={<Link to="/explore" className="btn-primary btn-sm">Browse events</Link>}
          />
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {visible.map((r) => (
            <li key={r.id} className="py-3.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <Link to={`/events/${r.event_id}`} className="text-[13.5px] font-medium hover:underline hover:underline-offset-2">
                      {r.event?.title ?? 'Event'}
                    </Link>
                    <RegistrationStatusBadge status={r.status} />
                  </div>
                  <p className="mt-0.5 text-[12px] text-ink-500">
                    {r.event ? `${fmtDate(r.event.start_at)} · ${r.event.venue}` : `Registration ${r.id.slice(0, 8)}`}
                  </p>
                  {r.status === 'waitlisted' && (
                    <p className="mt-1 text-[12px] text-warning-700">Promoted automatically if a confirmed seat frees up</p>
                  )}
                  {r.status === 'attended' && r.checked_in_at && (
                    <p className="mt-1 text-[12px] text-success-700">Checked in {fmtDate(r.checked_in_at)}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {r.status === 'confirmed' && <Link className="btn-secondary btn-sm" to="/my-tickets">Ticket</Link>}
                  {(r.status === 'confirmed' || r.status === 'waitlisted') && (
                    <button className="btn-ghost btn-sm text-danger-600 hover:bg-raised" onClick={() => setPending(r)}>Cancel</button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        title="Cancel this registration"
        description={
          pending?.status === 'confirmed'
            ? 'The seat is released immediately and the oldest waitlisted student is promoted. This cannot be undone.'
            : 'You lose the waitlist place. This cannot be undone.'
        }
        confirmLabel="Cancel registration"
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && cancel(pending.id)}
      >
        {pending && (
          <div className="well px-3 py-2.5">
            <p className="text-[13px] font-medium">{pending.event?.title ?? 'This event'}</p>
            <p className="mt-0.5 text-[12px] text-ink-500">{pending.event ? fmtDate(pending.event.start_at) : ''}</p>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tickets — the stub                                                  */
/* ------------------------------------------------------------------ */
export function MyTickets() {
  const { profile } = useAuth()
  const toast = useToast()
  const [regs, setRegs] = useState<Registration[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    if (!profile) return
    supabase.from('event_registrations').select('*, events(*)').eq('user_id', profile.id).in('status', ['confirmed', 'attended']).order('created_at', { ascending: false })
      .then(({ data }) => { setRegs(normalizeRegistrations((data as Registration[]) ?? [])); setLoading(false) })
  }, [profile])

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(code)
      toast.push('Ticket code copied', 'success')
      window.setTimeout(() => setCopied(''), 2000)
    } catch {
      toast.push('Copy failed — select the code and copy it manually', 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="My tickets"
        description="One ticket per confirmed seat. The code is issued by the database and admits once."
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="skeleton h-48" />)}</div>
      ) : regs.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No tickets yet"
            description="A ticket exists only for a confirmed seat. Waitlisted students get one if a seat frees up."
            action={<Link to="/explore" className="btn-primary btn-sm">Find an event</Link>}
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {regs.map((r) => (
            <article key={r.id} className="card relative overflow-hidden">
              <div className="p-4">
                <p className="text-[11px] text-ink-500">CampusFlow · admission</p>
                <h2 className="mt-1 text-[17px] leading-snug">{r.event?.title ?? 'Event'}</h2>
                <p className="mt-1 text-[12px] text-ink-500">
                  {r.event ? `${fmtDate(r.event.start_at)} · ${r.event.venue}` : ''}
                </p>

                <div className="mt-4 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-400">Ticket code</p>
                    <p className="figure mt-1 break-all text-[13px]">{r.ticket_code}</p>
                    <button className="btn-secondary btn-sm mt-2.5" onClick={() => r.ticket_code && copy(r.ticket_code)}>
                      {copied === r.ticket_code ? 'Copied' : 'Copy code'}
                    </button>
                    {r.status === 'attended' && (
                      <div className="mt-4">
                      <p className="stamp stamp-admitted">
                        Admitted
                        {r.checked_in_at && (
                          <span className="ml-1.5 opacity-70">
                            {new Date(r.checked_in_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                          </span>
                        )}
                      </p>
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 rounded border border-line bg-white p-2">
                    {r.ticket_code
                      ? <QRCodeDisplay value={r.ticket_code} size={104} bare />
                      : <div className="grid h-[104px] w-[104px] place-items-center text-center text-[11px] text-ink-400">No code</div>}
                  </div>
                </div>
              </div>

              {/* perforation: the fold on a paper ticket */}
              <div className="relative">
                <div className="perforation" />
                <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-line bg-canvas" aria-hidden="true" />
                <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full border border-line bg-canvas" aria-hidden="true" />
              </div>

              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="figure text-[11px] text-ink-400">Reg. {fmtDateShort(r.created_at)}</span>
                <Link to={`/events/${r.event_id}`} className="text-[12px] text-ink-700 hover:text-ink-900">Event page</Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-5 max-w-2xl text-[12px] leading-relaxed text-ink-500">
        The QR encodes the ticket code as-is. A scan marks attendance once; a second scan is refused, and
        both attempts are written to the audit log.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */
export function NotificationsPage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'subscribed' | 'reconnecting'>('connecting')
  const requestVersion = useRef(0)
  const userId = profile?.id

  const load = useCallback(async () => {
    if (!userId) return
    const version = ++requestVersion.current
    const { data, error: loadError } = await supabase.from('notifications').select('*')
      .eq('user_id', userId).order('created_at', { ascending: false })
    if (version !== requestVersion.current) return
    if (loadError) {
      setError(loadError.message)
      setLoading(false)
      return
    }
    setError('')
    setItems((data as Notification[]) ?? [])
    setLoading(false)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    let active = true
    const channel = supabase
      .channel(`notif-page-${userId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          if (!active) return
          requestVersion.current++
          if (payload.eventType === 'DELETE') {
            const deleted = payload.old
            if (deleted.user_id === userId && typeof deleted.id === 'string') {
              setItems((current) => current.filter((item) => item.id !== deleted.id))
            }
            return
          }

          const incoming = payload.new
          if (!isNotification(incoming) || incoming.user_id !== userId) return
          setItems((current) => {
            const byId = new Map(current.map((item) => [item.id, item]))
            byId.set(incoming.id, incoming)
            return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at))
          })
        })
      .subscribe((status) => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('subscribed')
          void load()
        } else {
          setRealtimeStatus('reconnecting')
        }
      })

    // Load history immediately; the SUBSCRIBED refresh closes the gap between
    // this request and joining the Realtime channel.
    void load()
    return () => {
      active = false
      requestVersion.current++
      void supabase.removeChannel(channel)
    }
  }, [load, userId])

  async function mark(id: string) {
    const { error: updateError } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id)
    if (updateError) { toast.push(updateError.message, 'error'); return }
    void load()
  }
  async function markAll() {
    if (!userId) return
    const { error: updateError } = await supabase.from('notifications').update({ read_at: new Date().toISOString() })
      .eq('user_id', userId).is('read_at', null)
    if (updateError) { toast.push(updateError.message, 'error'); return }
    toast.push('All notifications marked as read', 'success')
    void load()
  }

  const unread = items.filter((n) => !n.read_at).length

  return (
    <div data-realtime-status={realtimeStatus} data-notifications-loaded={!loading}>
      <PageHeader
        title="Notifications"
        description="Announcements, waitlist promotions and registration results. New ones arrive without a reload."
        actions={unread > 0 ? <button className="btn-secondary btn-sm" onClick={markAll}>Mark all read</button> : undefined}
      />

      {realtimeStatus !== 'subscribed' && (
        <p className="mb-4 text-[12px] text-ink-500" role="status" aria-live="polite">
          Live updates are {realtimeStatus === 'connecting' ? 'connecting' : 'reconnecting'}. Existing notifications remain available.
        </p>
      )}
      {error && (
        <div className="notice notice-danger mb-4" role="alert">
          <span>Couldn’t refresh notification history: {error}</span>
          <button className="btn-ghost btn-sm ml-2" onClick={() => { void load() }}>Try again</button>
        </div>
      )}
      {loading ? (
        <div className="skeleton h-24" />
      ) : items.length === 0 && error ? null : items.length === 0 ? (
        <div className="card">
          <EmptyState title="Nothing waiting" description="Announcements from organizers and waitlist promotions land here." />
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {items.map((n) => (
            <li key={n.id} data-notification-id={n.id} className="py-3.5">
              <div className="flex items-baseline justify-between gap-4">
                <div className="flex min-w-0 items-baseline gap-2">
                  {!n.read_at && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />}
                  <p className={`truncate text-[13px] ${n.read_at ? 'text-ink-700' : 'font-medium text-ink-900'}`}>{n.title}</p>
                </div>
                <time className="figure shrink-0 text-[11px] text-ink-400" dateTime={n.created_at}>{fmtDate(n.created_at)}</time>
              </div>
              <p className="mt-1 pl-3.5 text-[12.5px] leading-relaxed text-ink-700">{n.message}</p>
              {!n.read_at && (
                <button className="btn-ghost btn-sm mt-1.5" onClick={() => mark(n.id)}>Mark read</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function isNotification(value: Record<string, unknown>): value is Notification & Record<string, unknown> {
  return typeof value.id === 'string'
    && typeof value.user_id === 'string'
    && (value.event_id === null || typeof value.event_id === 'string')
    && typeof value.title === 'string'
    && typeof value.message === 'string'
    && (value.read_at === null || typeof value.read_at === 'string')
    && typeof value.created_at === 'string'
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */
export function ProfilePage() {
  const { profile, refreshProfile } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [dept, setDept] = useState(profile?.department ?? '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { setName(profile?.full_name ?? ''); setDept(profile?.department ?? '') }, [profile])

  async function save() {
    if (!profile) return
    if (!name.trim()) { setErr('A name is required.'); return }
    setErr(''); setBusy(true)
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), department: dept || null }).eq('id', profile.id)
    setBusy(false)
    if (error) { setErr(error.message); toast.push(error.message, 'error'); return }
    toast.push('Profile updated', 'success')
    refreshProfile()
  }

  return (
    <div className="max-w-[640px]">
      <PageHeader title="Profile" description="Organizers of the events you register for see this name and department." />

      <div className="mb-6 flex items-center gap-3 border-b border-line pb-4">
        <span className="figure grid h-10 w-10 place-items-center rounded-full border border-line-strong text-[13px]">
          {(profile?.full_name ?? '?').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[13.5px] font-medium">{profile?.full_name}</p>
            <RoleBadge role={profile?.role ?? 'student'} />
          </div>
          <p className="truncate text-[12px] text-ink-500">{profile?.email}</p>
        </div>
        {profile?.role !== 'student' && (
          <Link to={profile?.role === 'admin' ? '/admin' : '/organizer'} className="btn-secondary btn-sm ml-auto">
            {profile?.role === 'admin' ? 'Admin' : 'Organizer'} workspace
          </Link>
        )}
      </div>

      <div className="space-y-4">
        <FormField label="Full name" htmlFor="profile-name" error={err || undefined}>
          <input id="profile-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Department" hint="Optional. Helps organizers group participants." htmlFor="profile-dept">
          <input id="profile-dept" className="input" value={dept} onChange={(e) => setDept(e.target.value)} />
        </FormField>
        <FormField label="Email" hint="Managed by the sign-in provider and not editable here." htmlFor="profile-email">
          <input id="profile-email" className="input" value={profile?.email ?? ''} readOnly disabled />
        </FormField>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        <Link to="/security" className="text-[12px] text-ink-700 hover:text-ink-900">Security settings</Link>
      </div>
    </div>
  )
}
