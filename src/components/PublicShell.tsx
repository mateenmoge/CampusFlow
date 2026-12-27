import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Brand from './Brand'
import Icon from './ui/Icon'

const links = [
  { to: '/explore', label: 'Discover events' },
  { to: '/#how-it-works', label: 'How it works' },
]

export default function PublicShell() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  // The landing page owns its own section rhythm, so it gets no shell padding.
  const isLanding = pathname === '/'

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a href="#main" className="skip-link">Skip to main content</a>

      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Brand />

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className="top-link">{l.label}</NavLink>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-4 md:flex">
            <Link to="/login" className="text-[13px] text-ink-700 hover:text-ink-900">Log in</Link>
            <Link to="/register" className="btn-primary btn-sm">Create account</Link>
          </div>

          <button
            className="ml-auto rounded p-1.5 text-ink-700 hover:bg-raised md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="public-mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
        </div>

        {open && (
          <div id="public-mobile-nav" className="border-t border-line bg-surface px-4 py-3 md:hidden">
            <nav className="flex flex-col" aria-label="Primary mobile">
              {links.map((l) => (
                <Link key={l.to} to={l.to} className="border-b border-line px-1 py-2.5 text-[13px] text-ink-700" onClick={() => setOpen(false)}>
                  {l.label}
                </Link>
              ))}
              <div className="mt-3 flex items-center justify-between">
                <Link to="/login" className="text-[13px] text-ink-700" onClick={() => setOpen(false)}>Log in</Link>
                <Link to="/register" className="btn-primary btn-sm" onClick={() => setOpen(false)}>Create account</Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={
          isLanding
            ? 'flex-1 outline-none'
            : 'mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 outline-none sm:px-6 lg:px-8'
        }
      >
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-line">
        <div className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Brand />
              <p className="mt-3 max-w-[15rem] text-[12px] leading-relaxed text-ink-500">
                The event register for campus clubs: capacity, waitlists, tickets and attendance in one place.
              </p>
            </div>
            <FooterCol title="Students" items={[['Discover events', '/explore'], ['My tickets', '/my-tickets'], ['Notifications', '/notifications']]} />
            <FooterCol title="Organizers" items={[['Create an event', '/organizer/create'], ['Manage events', '/organizer/events'], ['QR scanner', '/organizer/scanner']]} />
            <FooterCol title="Account" items={[['Log in', '/login'], ['Create account', '/register'], ['Reset password', '/forgot-password']]} />
          </div>
          <div className="mt-8 flex flex-col gap-1 border-t border-line pt-5 text-[11.5px] text-ink-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} CampusFlow · built for Lambda Hackathon @ IIT Hyderabad</p>
            <p>Clubs and events focus area</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterCol({ title, items }: { title: string; items: Array<[string, string]> }) {
  return (
    <div>
      <p className="text-[12px] font-medium text-ink-900">{title}</p>
      <ul className="mt-2.5 space-y-1.5">
        {items.map(([label, to]) => (
          <li key={to}>
            <Link to={to} className="text-[12px] text-ink-500 hover:text-ink-900">{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
