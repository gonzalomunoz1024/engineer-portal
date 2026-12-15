import { Link, NavLink } from 'react-router-dom'
import type { ThemeMode } from '../hooks/useTheme'
import { cx } from '../lib/cx'
import { searchShortcut } from '../lib/platform'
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

function NavItem({ to, className, children }: { to: string; className?: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cx(
          'rounded-full px-3 py-1.5 text-footnote font-medium transition-colors',
          isActive ? 'bg-accent-tint text-accent' : 'text-secondary hover:bg-surface-secondary hover:text-primary',
          className,
        )
      }
    >
      {children}
    </NavLink>
  )
}

/** Translucent bar: home, search, the few places that are not a product, theme. Nothing else competes with the page. */
export function AppHeader({
  onSearch,
  mode,
  onCycleTheme,
}: {
  onSearch: () => void
  mode: ThemeMode
  onCycleTheme: () => void
}) {
  return (
    <header className="material-panel sticky top-0 z-40 !rounded-none !shadow-none [box-shadow:0_1px_0_var(--color-border-light)!important]">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-2 px-4 sm:gap-4 sm:px-5">
        <Link to="/workspace" className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight whitespace-nowrap">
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
          <kbd className="font-sans text-caption2">{searchShortcut()}</kbd>
        </button>
        {/* on a phone the field becomes a button: search is never more than one tap away */}
        <button onClick={onSearch} aria-label="Search" className="rounded-full p-2 text-secondary hover:bg-surface-secondary hover:text-primary sm:hidden">
          <Icon name="search" size={18} />
        </button>
        {/* on a phone these two are on the home page and in search; the bar keeps to search and Hub */}
        <NavItem to="/paths" className="hidden md:block">Paths</NavItem>
        <NavItem to="/glossary" className="hidden md:block">Glossary</NavItem>
        <NavItem to="/hub">Hub</NavItem>
        <ThemeToggle mode={mode} onCycle={onCycleTheme} />
      </div>
    </header>
  )
}
