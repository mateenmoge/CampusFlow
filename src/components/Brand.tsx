import { Link } from 'react-router-dom'

/**
 * Wordmark plus one flat mark. No gradient tile, no glossy glyph: the mark is the
 * gate arch from the product's own idea (a door you are admitted through), solid ink.
 */
export default function Brand({ tone = 'dark', to = '/' }: { tone?: 'dark' | 'light'; to?: string }) {
  const ink = tone === 'light' ? 'text-surface' : 'text-ink-900'
  const sub = tone === 'light' ? 'text-surface/50' : 'text-ink-500'
  return (
    <Link to={to} className="flex items-center gap-2" aria-label="CampusFlow home">
      <svg width="18" height="20" viewBox="0 0 18 20" fill="none" aria-hidden="true" className={ink}>
        <path d="M2 19V9a7 7 0 0 1 14 0v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        <path d="M6 19v-8a3 3 0 0 1 6 0v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
      </svg>
      <span className="leading-none">
        <span className={`display block text-[17px] ${ink}`}>CampusFlow</span>
        <span className={`hidden sm:block text-[11px] ${sub} mt-1`}>Campus event register</span>
      </span>
    </Link>
  )
}
