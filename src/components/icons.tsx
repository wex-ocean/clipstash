import type { ReactNode } from "react"

interface IconProps {
  className?: string
}

function IconShell({
  className,
  children
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true">
      {children}
    </svg>
  )
}

export function ClipstashLogoIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true">
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        fill="var(--accent)"
        fillOpacity="0.16"
        stroke="var(--accent-text)"
        strokeWidth="1.6"
      />
      <path
        d="M8.5 9.5h7M8.5 13h5M8.5 16.5h3"
        stroke="var(--accent-text)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function SearchIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <circle cx="11" cy="11" r="6" />
      <path d="m16.5 16.5 4 4" />
    </IconShell>
  )
}

export function PinIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </IconShell>
  )
}

export function CopyIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </IconShell>
  )
}

export function TrashIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
      <path d="M10 11v6M14 11v6" />
    </IconShell>
  )
}

export function MoreIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <circle cx="5" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.25" fill="currentColor" stroke="none" />
    </IconShell>
  )
}

export function ExportIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M5 19h14" />
    </IconShell>
  )
}

export function ImportIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="M12 19V8" />
      <path d="m7.5 12.5 4.5-4.5 4.5 4.5" />
      <path d="M5 4h14" />
    </IconShell>
  )
}

export function SettingsIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </IconShell>
  )
}

export function PauseIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <rect x="6.5" y="5" width="3.5" height="14" rx="1" />
      <rect x="14" y="5" width="3.5" height="14" rx="1" />
    </IconShell>
  )
}

export function PlayIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="M7.5 5.5 18 12 7.5 18.5V5.5Z" />
    </IconShell>
  )
}

export function CloseIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </IconShell>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </IconShell>
  )
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <IconShell className={className}>
      <path d="m6 9 6 6 6-6" />
    </IconShell>
  )
}
