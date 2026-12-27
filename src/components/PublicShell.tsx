import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Brand from './Brand'
import Icon from './ui/Icon'

const links = [
  { to: '/explore', label: 'Discover Events' },
  { to: '/#how-it-works', label: 'About' },
]

export default function PublicShell() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  // The landing page owns its own full-bleed section backgrounds, so it gets no shell padding.
  const isLanding = pathname === '/'

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <a href="#main" className="skip-link">Skip to main content</a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Brand />

          <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Primary">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className="top-link">{l.label}</NavLink>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-2 md:flex">
            <Link to="/login" className="btn-ghost">Login</Link>
            <Link to="/register" className="btn-primary">Get Started</Link>
          </div>

          <button
            className="ml-auto rounded-lg p-2 text-ink-700 hover:bg-canvas md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="public-mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
        </div>

        {open && (
          <div id="public-mobile-nav" className="border-t border-line bg-surface px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Primary mobile">
              {links.map((l) => (
                <Link key={l.to} to={l.to} className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-canvas" onClick={() => setOpen(false)}>
                  {l.label}
                </Link>
              ))}
              <div className="mt-2 flex gap-2">
                <Link to="/login" className="btn-secondary flex-1" onClick={() => setOpen(false)}>Login</Link>
                <Link to="/register" className="btn-primary flex-1" onClick={() => setOpen(false)}>Get Started</Link>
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
            : 'mx-auto w-full max-w-[1180px] flex-1 px-4 py-8 outline-none sm:px-6 lg:px-8'
        }
      >
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface mt-16">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Brand />
              <p className="text-[13px] muted mt-3 max-w-xs leading-relaxed">
                One campus. Every event. Zero registration chaos. Built for students, organizers and administrators.
              </p>
            </div>
            <FooterCol title="Students" items={[['Discover events', '/explore'], ['My tickets', '/my-tickets'], ['Notifications', '/notifications']]} />
            <FooterCol title="Organizers" items={[['Create an event', '/organizer/create'], ['Manage events', '/organizer/events'], ['QR scanner', '/organizer/scanner']]} />
            <FooterCol title="Account" items={[['Login', '/login'], ['Create account', '/register'], ['Reset password', '/forgot-password']]} />
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-line pt-6 text-xs muted sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} CampusFlow · Built for Lambda Hackathon @ IIT Hyderabad</p>
            <p>Clubs &amp; Events focus area</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterCol({ title, items }: { title: string; items: Array<[string, string]> }) {
  return (
    <div>
      <p className="text-[13px] font-bold">{title}</p>
      <ul className="mt-3 space-y-2">
        {items.map(([label, to]) => (
          <li key={to}>
            <Link to={to} className="text-[13px] muted hover:text-brand-700">{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
