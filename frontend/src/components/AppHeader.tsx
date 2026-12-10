import { Link, NavLink } from 'react-router-dom'
import type { ThemeMode } from '../hooks/useTheme'
import { cx } from '../lib/cx'
import { ThemeToggle } from './ThemeToggle'
import { Icon } from './ui/Icons'

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="text-accent">
      <rect x="10" y="10" width="80" height="80" rx="24" fill="currentColor" opacity="0.12" />
      <path d="M32 38h36M32 51h36M32 64h22" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
}

/** Translucent bar: home, search, Hub, theme. Nothing else competes with the page. */
export function AppHeader({
  onSearch,
  mode,
  onCycleTheme,
}: {
  onSearch: () => void
  mode: ThemeMode
  onCycleTheme: () => void
}) {
  const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)
  return (
    <header className="material-panel sticky top-0 z-40 !rounded-none !shadow-none [box-shadow:0_1px_0_var(--color-border-light)!important]">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-4 px-5">
        <Link to="/" className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
          <Logo />
          Engineering Portal
        </Link>
        <div className="flex-1" />
        <button
          onClick={onSearch}
          className="hidden w-64 items-center gap-2 rounded-full bg-surface-secondary px-3.5 py-1.5 text-footnote text-tertiary transition-colors hover:text-secondary sm:flex"
        >
          <Icon name="search" size={15} />
          <span className="flex-1 text-left">Search</span>
          <kbd className="font-sans text-caption2">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <NavLink
          to="/hub"
          className={({ isActive }) =>
            cx(
              'rounded-full px-3 py-1.5 text-footnote font-medium transition-colors',
              isActive ? 'bg-accent-tint text-accent' : 'text-secondary hover:bg-surface-secondary hover:text-primary',
            )
          }
        >
          Hub
        </NavLink>
        <ThemeToggle mode={mode} onCycle={onCycleTheme} />
      </div>
    </header>
  )
}
