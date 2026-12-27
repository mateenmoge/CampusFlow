interface Props {
  message: string
  onRetry?: () => void
}

/** Visible failure state — previously a failed load looked identical to "no data". */
export default function ErrorState({ message, onRetry }: Props) {
  return (
    <div role="alert" className="card p-6 border-amber-200 bg-amber-50">
      <p className="font-semibold text-amber-900">Couldn’t load this data</p>
      <p className="text-sm text-amber-800 mt-1">{message}</p>
      <p className="text-xs text-amber-700 mt-1">
        Check your connection. If you are offline, the page will not show stale events.
      </p>
      {onRetry && <button className="btn-secondary mt-4" onClick={onRetry}>Try again</button>}
    </div>
  )
}
