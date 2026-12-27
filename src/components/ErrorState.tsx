import Icon from './ui/Icon'

interface Props {
  message: string
  onRetry?: () => void
}

/** Visible failure state — previously a failed load looked identical to "no data". */
export default function ErrorState({ message, onRetry }: Props) {
  return (
    <div role="alert" className="card border-l-2 border-l-warning-600 p-4 sm:p-5">
      <div className="flex items-start gap-2.5">
        <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-warning-600" />
        <div className="min-w-0">
          <p className="text-[13px] font-medium">Couldn’t load this data</p>
          <p className="mt-1 break-words text-[12.5px] leading-relaxed text-ink-700">{message}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-500">
            Check the connection and try again. Nothing stale is shown in the meantime.
          </p>
          {onRetry && (
            <button className="btn-secondary btn-sm mt-3" onClick={onRetry}>
              <Icon name="activity" size={13} /> Try again
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
