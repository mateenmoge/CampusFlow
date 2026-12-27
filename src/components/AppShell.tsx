import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { navForRole } from '../lib/nav'
import Brand from './Brand'
import Icon from './ui/Icon'

export default function AppShell() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => { setOpen(false) }, [location.pathname])

  useEffect(() => {
    if (!profile) return
    const refresh = () => {
      supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', profile.id).is('read_at', null)
        .then(({ count }) => setUnread(count ?? 0))
    }
    refresh()
    const channel = supabase
      .channel(`shell-notifications-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, refresh)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [profile])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const groups = navForRole(profile?.role ?? 'student')
  const initials = (profile?.full_name ?? '?').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
        <Brand tone="light" />
        <button className="lg:hidden text-white/70 hover:text-white p-1.5" onClick={() => setOpen(false)} aria-label="Close navigation">
          <Icon name="close" size={20} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto scroll-area px-3 py-4 space-y-6" aria-label="Main navigation">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">{group.title}</p>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `side-link ${isActive ? 'side-link-active' : ''}`}
                  >
                    <Icon name={item.icon} size={18} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.to === '/notifications' && unread > 0 && (
                      <span className="ml-auto rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {unread}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">
            {initials || 'C'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">{profile?.full_name}</p>
            <p className="truncate text-[11px] capitalize text-white/45">{profile?.role}</p>
          </div>
          <button onClick={handleSignOut} className="rounded-lg p-2 text-white/55 hover:bg-white/10 hover:text-white" aria-label="Log out" title="Log out">
            <Icon name="logout" size={17} />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main" className="skip-link">Skip to main content</a>

      {/* desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[264px]">{sidebar}</aside>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-[280px] shadow-2xl animate-rise">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button className="lg:hidden rounded-lg p-2 text-ink-700 hover:bg-canvas" onClick={() => setOpen(true)} aria-label="Open navigation">
              <Icon name="menu" size={20} />
            </button>
            <div className="lg:hidden"><Brand /></div>

            <div className="hidden lg:flex items-center gap-2 text-[13px] text-ink-500">
              <span className="font-medium text-ink-700">CampusFlow</span>
              <Icon name="chevronRight" size={14} />
              <span>{currentSection(location.pathname)}</span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Link
                to="/notifications"
                className="relative rounded-lg p-2 text-ink-500 hover:bg-canvas hover:text-ink-900"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              >
                <Icon name="bell" size={19} />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger-600 px-1 text-[10px] font-bold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              <Link to="/explore" className="btn-secondary btn-sm hidden sm:inline-flex">
                <Icon name="compass" size={15} /> Discover
              </Link>
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 outline-none">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function currentSection(pathname: string): string {
  if (pathname.startsWith('/organizer/events/')) return 'Event participants'
  if (pathname.startsWith('/organizer')) return 'Organizer'
  if (pathname.startsWith('/admin')) return 'Administration'
  if (pathname.startsWith('/my-')) return 'My activity'
  if (pathname.startsWith('/events/')) return 'Event details'
  const map: Record<string, string> = {
    '/dashboard': 'Overview',
    '/explore': 'Discover events',
    '/events': 'Event',
    '/notifications': 'Notifications',
    '/profile': 'Profile',
    '/security': 'Security',
    '/mfa': 'Two-factor',
  }
  return map[pathname] ?? 'CampusFlow'
}
