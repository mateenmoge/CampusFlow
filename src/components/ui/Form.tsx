import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import Icon from './Icon'

export function FormField({
  label,
  hint,
  error,
  htmlFor,
  children,
  className = '',
}: {
  label: string
  hint?: string
  error?: string
  htmlFor?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  )
}

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  hint?: string
  error?: string
}

/** Password input with a visibility toggle — labelled, keyboard operable. */
export function PasswordField({ label, hint, error, id, ...rest }: PasswordFieldProps) {
  const generated = useId()
  const inputId = id ?? generated
  const [visible, setVisible] = useState(false)
  return (
    <FormField label={label} hint={hint} error={error} htmlFor={inputId}>
      <div className="relative">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          className={`input pr-11 ${error ? 'input-error' : ''}`}
          aria-invalid={error ? true : undefined}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-ink-400 hover:text-ink-700"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </div>
    </FormField>
  )
}
