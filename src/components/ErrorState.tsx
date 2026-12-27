import Icon from './ui/Icon'

interface Props {
  message: string
  onRetry?: () => void
}

/** Visible failure state — previously a failed load looked identical to "no data". */
export default function ErrorState({ message, onRetry }: Props) {
  return (
    <div role="alert" className="card border-warning-600/25 bg-warning-50 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-warning-600 text-white">
          <Icon name="alert" size={17} />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-warning-700">Couldn’t load this data</p>
          <p className="mt-1 break-words text-[13px] leading-relaxed text-warning-700/85">{message}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-warning-700/70">
            Check your connection and try again. Nothing stale is shown in the meantime.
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
