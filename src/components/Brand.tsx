import { Link } from 'react-router-dom'

export default function Brand({ tone = 'dark', to = '/' }: { tone?: 'dark' | 'light'; to?: string }) {
  const text = tone === 'light' ? 'text-white' : 'text-ink-900'
  const sub = tone === 'light' ? 'text-white/45' : 'text-ink-500'
  return (
    <Link to={to} className="flex items-center gap-2.5 group" aria-label="CampusFlow home">
      <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-brand-600 text-white shadow-sm">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 17.5V9.5a6 6 0 0 1 12 0v8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M9.5 17.5v-6a2.5 2.5 0 0 1 5 0v6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      </span>
      <span className="leading-none">
        <span className={`block text-[15px] font-bold tracking-tight ${text}`}>CampusFlow</span>
        <span className={`hidden sm:block text-[10px] font-medium tracking-wide ${sub} mt-1`}>Event operations</span>
      </span>
    </Link>
  )
}
