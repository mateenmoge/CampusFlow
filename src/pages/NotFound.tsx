import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="card p-10 text-center max-w-xl mx-auto mt-10">
      <p className="text-5xl font-black text-blue-800">404</p>
      <h1 className="text-xl font-bold mt-2">This page doesn’t exist</h1>
      <p className="text-sm text-slate-600 mt-2">
        The link may be outdated, or the event may have been removed.
      </p>
      <div className="mt-6 flex flex-wrap gap-3 justify-center">
        <Link to="/explore" className="btn-primary">Explore events</Link>
        <Link to="/" className="btn-secondary">Go to home</Link>
      </div>
    </div>
  )
}
