import Icon from './Icon'

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search…',
  label = 'Search',
  className = '',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label?: string
  className?: string
}) {
  return (
    <div className={`relative ${className}`}>
      <label className="sr-only" htmlFor="cf-search">{label}</label>
      <Icon name="search" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
      <input
        id="cf-search"
        type="search"
        className="input pl-10"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

export function FilterDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly T[]
  onChange: (value: T) => void
}) {
  return (
    <div>
      <label className="sr-only" htmlFor={`filter-${label}`}>{label}</label>
      <select
        id={`filter-${label}`}
        className="input py-2"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => <option key={o} value={o}>{o === 'All' ? `All ${label.toLowerCase()}` : o}</option>)}
      </select>
    </div>
  )
}
