import Icon, { type IconName } from './ui/Icon'

/**
 * Event cards need a visual header. There are no uploaded images in the product,
 * so covers are deterministic from the category — real data, no stock photos.
 */
const palette: Record<string, { from: string; to: string; icon: IconName }> = {
  Technical: { from: '#1e2f63', to: '#3451d1', icon: 'activity' },
  Workshop: { from: '#123c52', to: '#1f6f8b', icon: 'sparkles' },
  Cultural: { from: '#4a1d4f', to: '#8a3f8f', icon: 'sparkles' },
  Sports: { from: '#12432f', to: '#16a36a', icon: 'activity' },
  Academic: { from: '#1b2b4d', to: '#3b5aa8', icon: 'building' },
  Entrepreneurship: { from: '#4d2a12', to: '#b4651d', icon: 'sparkles' },
  Arts: { from: '#40202f', to: '#9d3f63', icon: 'sparkles' },
  Competition: { from: '#3d1f1f', to: '#b33636', icon: 'shield' },
  Other: { from: '#1d2436', to: '#46536e', icon: 'calendar' },
}

export default function EventCover({
  category,
  title,
  size = 'md',
  className = '',
}: {
  category: string
  title: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const tone = palette[category] ?? palette.Other
  const heights = { sm: 'h-24', md: 'h-32', lg: 'h-48 sm:h-56' }
  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

  return (
    <div
      className={`relative overflow-hidden ${heights[size]} ${className}`}
      style={{ background: `linear-gradient(135deg, ${tone.from} 0%, ${tone.to} 100%)` }}
      aria-hidden="true"
    >
      {/* restrained geometric texture */}
      <div
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 22%, #fff 0 1.5px, transparent 1.6px), radial-gradient(circle at 68% 74%, #fff 0 1.5px, transparent 1.6px)',
          backgroundSize: '38px 38px, 52px 52px',
        }}
      />
      <div className="absolute -right-6 -bottom-8 h-28 w-28 rounded-full border border-white/20" />
      <div className="absolute right-10 -top-10 h-20 w-20 rounded-full border border-white/15" />
      <div className="relative flex h-full items-center justify-between px-4">
        <span className="text-white/95 font-bold tracking-tight text-lg drop-shadow-sm">{initials}</span>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/15 text-white backdrop-blur-sm">
          <Icon name={tone.icon} size={16} />
        </span>
      </div>
    </div>
  )
}
