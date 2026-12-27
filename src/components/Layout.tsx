import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

export default function Layout() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!profile) return
    const refresh = () => {
      supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', profile.id).is('read_at', null)
        .then(({ count }) => setUnread(count ?? 0))
    }
    refresh()
    // Live badge: a waitlist promotion arrives without a page reload.
    const channel = supabase
      .channel(`notifications-${profile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` },
        refresh)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [profile])

  const links = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/explore', label: 'Explore Events' },
    { to: '/my-registrations', label: 'My Registrations' },
    { to: '/my-tickets', label: 'My Tickets' },
    { to: '/notifications', label: `Notifications${unread ? ` (${unread})` : ''}` },
    { to: '/profile', label: 'Profile' },
    { to: '/security', label: 'Security' },
  ]
  if (profile?.role === 'organizer' || profile?.role === 'admin') {
    links.push(
      { to: '/organizer', label: 'Organizer Dashboard' },
      { to: '/organizer/events', label: 'Manage Events' },
      { to: '/organizer/create', label: 'Create Event' },
      { to: '/organizer/scanner', label: 'Attendance Scanner' },
    )
  }
  if (profile?.role === 'admin') {
    links.push(
      { to: '/admin', label: 'Admin Overview' },
      { to: '/admin/users', label: 'User Management' },
      { to: '/admin/events', label: 'Event Management' },
      { to: '/admin/audit', label: 'Audit Logs' },
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main" className="skip-link">Skip to main content</a>
      <header className="bg-navy-900 text-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-blue-900 font-black">C</span>
            CampusFlow
          </Link>
          <span className="hidden md:block text-xs text-blue-200">One Campus. Every Event. Zero Registration Chaos.</span>
          <div className="ml-auto flex items-center gap-3">
            {profile ? (
              <>
                <span className="hidden sm:block text-sm text-blue-100">{profile.full_name} · <span className="capitalize">{profile.role}</span></span>
                <button className="text-sm bg-white/10 hover:bg-white/20 rounded-lg px-3 py-1.5" onClick={async () => { await signOut(); navigate('/login') }}>Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm hover:underline">Login</Link>
                <Link to="/register" className="text-sm bg-white text-blue-900 font-semibold rounded-lg px-3 py-1.5">Sign up</Link>
              </>
            )}
            <button className="md:hidden text-2xl leading-none" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
          </div>
        </div>
        {profile && (
          <nav className={`${open ? 'block' : 'hidden'} md:block border-t border-white/10`}>
            <div className="max-w-7xl mx-auto px-4 py-2 flex flex-col md:flex-row md:flex-wrap gap-1">
              {links.map(l => (
                <NavLink key={l.to} to={l.to} className={({ isActive }) => `rounded-lg px-3 py-1.5 text-sm ${isActive ? 'bg-white text-blue-900 font-semibold' : 'text-blue-100 hover:bg-white/10'}`}>{l.label}</NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 outline-none">
        <Outlet />
      </main>
      <footer className="border-t bg-white text-center text-xs text-slate-500 py-4">
        CampusFlow · Built for Lambda Hackathon @ IIT Hyderabad · Clubs & Events focus area
      </footer>
    </div>
  )
}
