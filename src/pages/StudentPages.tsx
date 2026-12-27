import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import EventCard from '../components/EventCard'
import { attachSeatCounts, normalizeRegistrations } from '../lib/types'
import { useToast } from '../components/Toast'
import { fmtDate, type EventRow, type Notification, type Registration } from '../lib/types'

export function Dashboard() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  const [regs, setRegs] = useState<Registration[]>([])
  const [notifs, setNotifs] = useState<Notification[]>([])
  useEffect(() => {
    supabase.from('events').select('*').eq('status', 'published').order('start_at').limit(3)
      .then(async ({ data }) => setEvents(await attachSeatCounts((data as EventRow[]) ?? [])))
    if (!profile) return
    supabase.from('event_registrations').select('*, events(*)').eq('user_id', profile.id).order('created_at', { ascending: false }).then(({ data }) => setRegs(normalizeRegistrations((data as Registration[]) ?? [])))
    supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(5).then(({ data }) => setNotifs((data as Notification[]) ?? []))
  }, [profile])
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Welcome, {profile?.full_name ?? 'Student'} 👋</h1>
      <section><div className="flex justify-between items-center"><h2 className="font-bold text-lg">Featured upcoming events</h2><Link className="text-blue-700 text-sm font-semibold" to="/explore">Explore all →</Link></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">{events.map(e => <EventCard key={e.id} e={e} />)}</div></section>
      <section><h2 className="font-bold text-lg">My registrations</h2>
        {regs.length === 0 ? <p className="text-slate-500 mt-2">No registrations yet. <Link className="text-blue-700 font-semibold" to="/explore">Browse events</Link></p> : (
          <div className="grid sm:grid-cols-2 gap-3 mt-3">{regs.map(r => (
            <div key={r.id} className="card p-4"><p className="font-semibold">{r.event?.title ?? r.event_id}</p><span className="badge bg-blue-50 text-blue-800 mt-1 capitalize">{r.status}</span><p className="text-xs text-slate-500 mt-1">{r.event ? fmtDate(r.event.start_at) : ''}</p></div>
          ))}</div>)}
      </section>
      <section><h2 className="font-bold text-lg">Recent notifications</h2>
        {notifs.length === 0 ? <p className="text-slate-500 mt-2">No notifications.</p> : notifs.map(n => (
          <div key={n.id} className="card p-3 mt-2"><p className="font-semibold text-sm">{n.title}</p><p className="text-sm text-slate-600">{n.message}</p></div>
        ))}
      </section>
    </div>
  )
}

export function MyRegistrations() {
  const { profile } = useAuth()
  const toast = useToast()
  const [regs, setRegs] = useState<Registration[]>([])
  const [msg, setMsg] = useState('')
  async function load() {
    if (!profile) return
    const { data } = await supabase.from('event_registrations').select('*, events(*)').eq('user_id', profile.id).order('created_at', { ascending: false })
    setRegs(normalizeRegistrations((data as Registration[]) ?? []))
  }
  useEffect(() => { load() }, [profile])
  async function cancel(id: string) {
    if (!confirm('Cancel this registration? If confirmed, the oldest waitlisted student will be promoted.')) return
    const { data, error } = await supabase.rpc('cancel_event_registration', { p_registration_id: id })
    const message = error ? error.message : (data as { message?: string })?.message ?? 'Cancelled.'
    setMsg(message)
    toast.push(message, error ? 'error' : 'success')
    load()
  }
  return (
    <div><h1 className="text-2xl font-bold">My Registrations</h1>{msg && <p className="mt-2 text-sm text-emerald-700">{msg}</p>}
      {regs.length === 0 ? <p className="mt-4 text-slate-500">No registrations yet.</p> : (
        <div className="space-y-3 mt-4">{regs.map(r => (
          <div key={r.id} className="card p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1"><p className="font-semibold">{r.event?.title ?? r.event_id}</p><p className="text-xs text-slate-500">{r.event ? fmtDate(r.event.start_at) : ''}</p></div>
            <span className="badge bg-blue-50 text-blue-800 capitalize">{r.status}</span>
            {r.status === 'confirmed' && <Link className="btn-secondary" to="/my-tickets">View ticket</Link>}
            {(r.status === 'confirmed' || r.status === 'waitlisted') && <button className="btn-danger" onClick={() => cancel(r.id)}>Cancel</button>}
          </div>))}</div>)}
    </div>
  )
}

export function MyTickets() {
  const { profile } = useAuth()
  const [regs, setRegs] = useState<Registration[]>([])
  useEffect(() => {
    if (!profile) return
    supabase.from('event_registrations').select('*, events(*)').eq('user_id', profile.id).eq('status', 'confirmed').order('created_at', { ascending: false })
      .then(({ data }) => setRegs(normalizeRegistrations((data as Registration[]) ?? [])))
  }, [profile])
  return (
    <div><h1 className="text-2xl font-bold">My Tickets</h1>
      {regs.length === 0 ? <p className="mt-4 text-slate-500">No confirmed tickets. Waitlisted students receive tickets only after promotion.</p> : (
        <div className="grid sm:grid-cols-2 gap-4 mt-4">{regs.map(r => (
          <div key={r.id} className="card p-5 text-center">
            <p className="font-bold">{r.event?.title}</p><p className="text-sm text-slate-500">{r.event ? fmtDate(r.event.start_at) : ''} · {r.event?.venue}</p>
            {r.ticket_code && <div className="my-4 flex justify-center"><QRCodeSVG value={r.ticket_code} size={180} /></div>}
            <p className="text-xs font-mono break-all">Ticket: {r.ticket_code}</p>
            <p className="text-xs text-slate-500 mt-1">Show this QR at the entrance. Each ticket works once.</p>
          </div>))}</div>)}
    </div>
  )
}

export function NotificationsPage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState<Notification[]>([])
  async function load() {
    if (!profile) return
    const { data } = await supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false })
    setItems((data as Notification[]) ?? [])
  }
  useEffect(() => {
    if (!profile) return
    load()
    // Live updates: a waitlist promotion arrives without a reload.
    const channel = supabase
      .channel(`notif-page-${profile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` },
        load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [profile])
  async function mark(id: string) { await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id); load() }
  async function markAll() {
    if (!profile) return
    await supabase.from('notifications').update({ read_at: new Date().toISOString() })
      .eq('user_id', profile.id).is('read_at', null)
    toast.push('All notifications marked as read.', 'success')
    load()
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {items.some(n => !n.read_at) && <button className="btn-secondary" onClick={markAll}>Mark all read</button>}
      </div>
      {items.length === 0 ? <p className="mt-4 text-slate-500">No notifications.</p> : items.map(n => (
        <div key={n.id} className={`card p-4 mt-3 ${n.read_at ? 'opacity-70' : ''}`}>
          <p className="font-semibold">{n.title} {!n.read_at && <span className="badge bg-blue-600 text-white ml-1">New</span>}</p>
          <p className="text-sm text-slate-600">{n.message}</p><p className="text-xs text-slate-500">{fmtDate(n.created_at)}</p>
          {!n.read_at && <button className="btn-secondary mt-2" onClick={() => mark(n.id)}>Mark read</button>}
        </div>))}
    </div>
  )
}

export function ProfilePage() {
  const { profile, refreshProfile } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [dept, setDept] = useState(profile?.department ?? '')
  const [msg, setMsg] = useState('')
  useEffect(() => { setName(profile?.full_name ?? ''); setDept(profile?.department ?? '') }, [profile])
  async function save() {
    if (!profile) return
    const { error } = await supabase.from('profiles').update({ full_name: name, department: dept || null }).eq('id', profile.id)
    setMsg(error ? error.message : 'Profile updated.')
    toast.push(error ? error.message : 'Profile updated.', error ? 'error' : 'success')
    refreshProfile()
  }
  return (
    <div className="max-w-lg"><h1 className="text-2xl font-bold">Profile</h1>
      <div className="card p-6 mt-4 space-y-4">
        <p className="text-sm">Email: {profile?.email} · Role: <span className="capitalize font-semibold">{profile?.role}</span></p>
        <div><label className="label" htmlFor="n">Full name</label><input id="n" className="input" value={name} onChange={e => setName(e.target.value)} /></div>
        <div><label className="label" htmlFor="d">Department</label><input id="d" className="input" value={dept} onChange={e => setDept(e.target.value)} /></div>
        <button className="btn-primary" onClick={save}>Save</button>{msg && <p className="text-sm text-emerald-700">{msg}</p>}
      </div></div>
  )
}
