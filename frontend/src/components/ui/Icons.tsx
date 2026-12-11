import type { ReactNode } from 'react'

/**
 * The icon set (from Atlas) — one voice for every glyph in the app.
 * SF-Symbols-adjacent: 24 viewBox, 1.7 stroke, round caps and joins.
 * Add glyphs here; never inline one-off SVGs in components.
 */
export type IconName =
  | 'close'
  | 'chevron-down'
  | 'chevron-right'
  | 'search'
  | 'warning'
  | 'gear'
  | 'sun'
  | 'moon'
  | 'copy'
  | 'check'
  | 'arrow-right'
  | 'info'
  | 'sparkle'
  | 'pulse'
  | 'doc'
  | 'flask'
  | 'command'
  | 'ring'
  | 'eye'
  | 'shield'
  | 'gauge'
  | 'plus'
  | 'trash'
  | 'pencil'
  | 'play'
  | 'plug'
  | 'grid'
  | 'arrow-left'
  | 'chevron-up'
  | 'thumb-up'
  | 'thumb-down'
  | 'clock'
  | 'refresh'
  | 'external'
  | 'heart-pulse'
  | 'wand'
  | 'grip'
  | 'image'
  | 'heading'
  | 'list'
  | 'list-ordered'
  | 'quote'
  | 'minus'
  | 'link'
  | 'bold'
  | 'italic'
  | 'layers'
  | 'undo'
  | 'sliders'
  | 'star'
  | 'star-filled'
  | 'tag'
  | 'book'
  | 'signpost'
  | 'share'
  | 'diagram'
  | 'code'
  | 'repeat'
  | 'history'
  | 'move'

const GLYPHS: Record<IconName, ReactNode> = {
  star: <path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4-3.9-3.8 5.4-.8z" strokeLinejoin="round" />,
  'star-filled': <path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4-3.9-3.8 5.4-.8z" strokeLinejoin="round" fill="currentColor" />,
  tag: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h5.9a1.5 1.5 0 0 1 1 .4l7.1 7.1a1.5 1.5 0 0 1 0 2.1l-5.9 5.9a1.5 1.5 0 0 1-2.1 0L4.4 12.4a1.5 1.5 0 0 1-.4-1z" strokeLinejoin="round" />
      <circle cx="8.5" cy="8.5" r="1.2" />
    </>
  ),
  book: <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13H6.5A1.5 1.5 0 0 0 5 18.5zM5 18.5A1.5 1.5 0 0 0 6.5 20H19v-3M9 8h6M9 11.5h4" strokeLinejoin="round" />,
  signpost: <path d="M12 3v18M12 5.5h6l2 2.25-2 2.25h-6zM12 12H6l-2 2.25L6 16.5h6z" strokeLinejoin="round" />,
  share: <path d="M12 15V4M8 7.5L12 4l4 3.5M6 11.5H5.5A1.5 1.5 0 0 0 4 13v5.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V13a1.5 1.5 0 0 0-1.5-1.5H18" strokeLinejoin="round" />,
  diagram: (
    <>
      <rect x="8.5" y="3.5" width="7" height="5" rx="1.3" />
      <rect x="3" y="15.5" width="7" height="5" rx="1.3" />
      <rect x="14" y="15.5" width="7" height="5" rx="1.3" />
      <path d="M12 8.5V12M6.5 15.5V12h11v3.5" strokeLinejoin="round" />
    </>
  ),
  code: <path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.5 5l-3 14" strokeLinejoin="round" />,
  repeat: <path d="M17 3.5l3 3-3 3M20 6.5H8a4 4 0 0 0-4 4V12M7 20.5l-3-3 3-3M4 17.5h12a4 4 0 0 0 4-4V12" strokeLinejoin="round" />,
  history: <path d="M4 12a8 8 0 1 0 2.6-5.9M4 5v3.5h3.5M12 8v4.2l2.8 1.8" strokeLinejoin="round" />,
  move: <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h4l2 2h7A1.5 1.5 0 0 1 20 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM10 13.5h5M13 11.5l2 2-2 2" strokeLinejoin="round" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1.1" fill="currentColor" stroke="none" /><circle cx="15" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.1" fill="currentColor" stroke="none" /><circle cx="15" cy="18" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4 17l4.5-4.5 3.5 3.5 3-3 5 5" strokeLinejoin="round" />
    </>
  ),
  heading: <path d="M6 5v14M18 5v14M6 12h12" />,
  list: <path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01" strokeWidth={2} />,
  'list-ordered': <path d="M10 7h10M10 12h10M10 17h10M4 5.5l1.5-1v5M4 14.5a1.5 1.5 0 0 1 3 0c0 1.5-3 2-3 4h3" strokeLinejoin="round" />,
  quote: <path d="M5 7h5v5H6.5v1.5A2.5 2.5 0 0 0 9 16M14 7h5v5h-3.5v1.5A2.5 2.5 0 0 0 18 16" strokeLinejoin="round" />,
  minus: <path d="M4 12h16" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" strokeLinejoin="round" strokeWidth={2.1} />,
  italic: <path d="M10 5h8M6 19h8M14 5l-4 14" />,
  layers: (
    <>
      <path d="M12 4l8.5 4.5L12 13 3.5 8.5z" strokeLinejoin="round" />
      <path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5" strokeLinejoin="round" />
    </>
  ),
  undo: <path d="M9 7L4.5 11.5 9 16M5 11.5h9.5a5 5 0 0 1 0 10H12" strokeLinejoin="round" />,
  sliders: <path d="M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1M16 4v4M10 10v4M18 16v4" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.5 1.5 0 0 0 1.5 1.3h6.2a1.5 1.5 0 0 0 1.5-1.3L17.5 7" strokeLinejoin="round" />
    </>
  ),
  pencil: <path d="M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.7 18.5l-4.2 1z" strokeLinejoin="round" />,
  play: <path d="M8 5.5v13l10.5-6.5z" strokeLinejoin="round" />,
  plug: (
    <>
      <path d="M9 3.5v4M15 3.5v4M6.5 7.5h11v3.5a5.5 5.5 0 0 1-11 0z" strokeLinejoin="round" />
      <path d="M12 16.5v4" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
    </>
  ),
  'arrow-left': <path d="M20 12H5M10.5 6l-6 6 6 6" strokeLinejoin="round" />,
  'chevron-up': <path d="M5 14.5l7-7 7 7" />,
  'thumb-up': <path d="M7.5 10.5v9h-3v-9zM7.5 10.5l3.6-6.3a1.7 1.7 0 0 1 3.1 1.2l-.7 3.6h5a1.8 1.8 0 0 1 1.7 2.2l-1.5 6.6a2 2 0 0 1-2 1.7H7.5" strokeLinejoin="round" />,
  'thumb-down': <path d="M7.5 13.5v-9h-3v9zM7.5 13.5l3.6 6.3a1.7 1.7 0 0 0 3.1-1.2l-.7-3.6h5a1.8 1.8 0 0 0 1.7-2.2l-1.5-6.6a2 2 0 0 0-2-1.7H7.5" strokeLinejoin="round" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" strokeLinejoin="round" />
    </>
  ),
  refresh: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" strokeLinejoin="round" />,
  external: <path d="M13.5 4.5h6v6M19.5 4.5l-8 8M17.5 13.5v5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 6 6.5h5" strokeLinejoin="round" />,
  'heart-pulse': <path d="M12 19.5S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3c0 5.7-8 10.2-8 10.2zM6.5 12h3l1.5-2.5 2 4 1.5-1.5h3" strokeLinejoin="round" />,
  wand: (
    <>
      <path d="M4.5 19.5l11-11M13.5 6.5l4 4" strokeLinejoin="round" />
      <path d="M18 3.5v3M16.5 5h3M6.5 4.5v2M5.5 5.5h2M19 15.5v2M18 16.5h2" />
    </>
  ),
  shield: <path d="M12 3l7 3v5.5c0 4.4-3 7.7-7 9.5-4-1.8-7-5.1-7-9.5V6l7-3z" fill="none" strokeLinejoin="round" />,
  gauge: (
    <>
      <path d="M5 17a8 8 0 1 1 14 0" fill="none" strokeLinecap="round" />
      <path d="M12 13.5L15.5 9" strokeLinecap="round" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  'chevron-down': <path d="M5 9.5l7 7 7-7" />,
  'chevron-right': <path d="M9.5 5l7 7-7 7" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M19.8 19.8l-4.2-4.2" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4.2 21 19.8H3z" strokeLinejoin="round" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="16.9" r="0.4" fill="currentColor" stroke="none" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </>
  ),
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" strokeLinejoin="round" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5.5 14.5A2.5 2.5 0 0 1 4 12.2V6.5A2.5 2.5 0 0 1 6.5 4h5.7a2.5 2.5 0 0 1 2.3 1.5" />
    </>
  ),
  check: <path d="M5 12.8l4.6 4.6L19 7" strokeLinejoin="round" />,
  'arrow-right': <path d="M4 12h15M13.5 6l6 6-6 6" strokeLinejoin="round" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11.5v4.5" />
      <circle cx="12" cy="8" r="0.5" fill="currentColor" stroke="none" />
    </>
  ),
  sparkle: (
    <path
      d="M12 3.5c.7 3.9 2.1 5.3 6 6-3.9.7-5.3 2.1-6 6-.7-3.9-2.1-5.3-6-6 3.9-.7 5.3-2.1 6-6zM18.7 14.6c.35 1.95 1.05 2.65 3 3-1.95.35-2.65 1.05-3 3-.35-1.95-1.05-2.65-3-3 1.95-.35 2.65-1.05 3-3z"
      strokeLinejoin="round"
    />
  ),
  pulse: <path d="M3 12.5h4l2.6-6.5 4.2 12 2.6-6.5H21" strokeLinejoin="round" />,
  doc: (
    <>
      <path d="M6.5 3.5h7.6L18.5 8v12.5h-12z" strokeLinejoin="round" />
      <path d="M14 3.8V8h4.3M9 12h6M9 15.5h6" />
    </>
  ),
  flask: (
    <>
      <path d="M9.5 3.5h5M10.5 3.5v5.2L4.9 18.4a1.8 1.8 0 0 0 1.6 2.6h11a1.8 1.8 0 0 0 1.6-2.6L13.5 8.7V3.5" strokeLinejoin="round" />
      <path d="M7.5 14.5h9" />
    </>
  ),
  command: (
    <path d="M9 9V6a3 3 0 1 0-3 3h3zm0 0v6m0-6h6m-6 6H6a3 3 0 1 0 3 3v-3zm6-6V6a3 3 0 1 1 3 3h-3zm0 0v6m0 0h3a3 3 0 1 1-3 3v-3z" strokeLinejoin="round" />
  ),
  ring: <circle cx="12" cy="12" r="8" />,
  eye: (
    <>
      <path d="M2.8 12S6.5 5.8 12 5.8 21.2 12 21.2 12 17.5 18.2 12 18.2 2.8 12 2.8 12z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.9" />
    </>
  ),
}

interface IconProps {
  name: IconName
  /** rendered square size in px (default 18) */
  size?: number
  className?: string
  strokeWidth?: number
}

export function Icon({ name, size = 18, className, strokeWidth = 1.7 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      {GLYPHS[name]}
    </svg>
  )
}
