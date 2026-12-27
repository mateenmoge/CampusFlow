import { Link } from 'react-router-dom'
import Icon from '../components/ui/Icon'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:py-24">
      <p className="text-[64px] font-black leading-none tracking-tighter text-line-strong sm:text-[84px]">404</p>
      <h1 className="mt-2 text-[22px] font-extrabold tracking-tight sm:text-2xl">This page doesn’t exist</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed muted">
        The link may be outdated, or the event may have been removed by its organizer.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/explore" className="btn-primary">
          <Icon name="compass" size={16} /> Explore events
        </Link>
        <Link to="/" className="btn-secondary">Go to home</Link>
      </div>
    </div>
  )
}
