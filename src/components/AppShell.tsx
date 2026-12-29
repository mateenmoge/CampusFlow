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
    if (!profile?.id) return
    let active = true
    const refresh = async () => {
      const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true })
        .eq('user_id', profile.id).is('read_at', null)
      if (!active) return
      if (error) {
        console.error('[CampusFlow] Could not refresh unread notification count.', error)
        return
      }
      setUnread(count ?? 0)
    }
    const channel = supabase
      .channel(`shell-notifications-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, refresh)
      .subscribe((status, error) => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          void refresh()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error(`[CampusFlow] Notification channel ${status.toLowerCase()}.`, error)
        }
      })
    void refresh()
    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [profile?.id])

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
    <div className="flex h-full flex-col bg-navy-900 text-surface">
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        <Brand tone="light" />
        <button className="rounded p-1.5 text-surface/50 hover:bg-white/10 hover:text-surface lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation">
          <Icon name="close" size={18} />
        </button>
      </div>

      <nav className="scroll-area flex-1 overflow-y-auto px-3 py-5" aria-label="Main navigation">
        {groups.map((group, index) => (
          <div key={group.title} className={index === 0 ? '' : 'mt-6'}>
            <p className="mb-2 px-2.5 text-[11px] leading-4 text-surface/40">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `side-link ${isActive ? 'side-link-active' : ''}`}
                  >
                    <Icon name={item.icon} size={16} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.to === '/notifications' && unread > 0 && (
                      <span className="figure ml-auto text-[11px] text-surface/55">{unread}</span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          <span className="figure grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/20 text-[11px] text-surface/80">
            {initials || 'C'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] leading-4 text-surface">{profile?.full_name}</p>
            <p className="truncate text-[11px] leading-4 capitalize text-surface/45">{profile?.role}</p>
          </div>
          <button onClick={handleSignOut} className="rounded p-1.5 text-surface/45 hover:bg-white/10 hover:text-surface" aria-label="Log out" title="Log out">
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main" className="skip-link">Skip to main content</a>

      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[248px]">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/55" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-[264px] rise">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur-sm">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button className="rounded p-1.5 text-ink-700 hover:bg-raised lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation">
              <Icon name="menu" size={18} />
            </button>
            <div className="lg:hidden"><Brand /></div>

            <div className="hidden items-center gap-1.5 text-[12px] text-ink-500 lg:flex">
              <span>CampusFlow</span>
              <Icon name="chevronRight" size={12} className="text-ink-400" />
              <span className="text-ink-900">{currentSection(location.pathname)}</span>
            </div>

            <div className="ml-auto flex items-center gap-1">
              <Link
                to="/notifications"
                className="relative rounded p-2 text-ink-500 hover:bg-raised hover:text-ink-900"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              >
                <Icon name="bell" size={18} />
                {unread > 0 && (
                  <span className="figure absolute right-1 top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-brand-600 px-1 text-[9px] text-surface">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              <Link to="/explore" className="btn-ghost btn-sm hidden sm:inline-flex">
                <Icon name="compass" size={14} /> Discover
              </Link>
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1120px] px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function currentSection(pathname: string): string {
  if (pathname.startsWith('/organizer/events/')) {
    return pathname.endsWith('/participants') ? 'Participants' : pathname.endsWith('/edit') ? 'Edit event' : 'Event'
  }
  if (pathname.startsWith('/organizer')) return 'Organizer'
  if (pathname.startsWith('/admin')) return 'Administration'
  if (pathname.startsWith('/my-')) return 'My activity'
  if (pathname.startsWith('/events/')) return 'Event'
  const map: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/login': 'Log in',
    '/register': 'Create account',
    '/forgot-password': 'Password reset',
    '/reset-password': 'New password',
    '/explore': 'Discover events',
    '/notifications': 'Notifications',
    '/profile': 'Profile',
    '/security': 'Security',
    '/mfa': 'Two-factor',
  }
  return map[pathname] ?? 'CampusFlow'
}
