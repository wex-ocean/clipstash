import { ClipstashLogoIcon, PauseIcon, PlayIcon, SettingsIcon } from "./icons"
import { MoreMenu } from "./more-menu"

interface HeaderProps {
  itemCount: number
  paused: boolean
  onTogglePause: () => void
  onOpenSettings: () => void
  onClearAll: () => void
  onStatusMessage: (
    message: string,
    tone?: "info" | "success" | "error"
  ) => void
}

export function Header({
  itemCount,
  paused,
  onTogglePause,
  onOpenSettings,
  onClearAll,
  onStatusMessage
}: HeaderProps) {
  return (
    <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface px-3">
      <div className="flex min-w-0 items-center gap-2">
        <ClipstashLogoIcon className="h-5 w-5 shrink-0" />
        <h1 className="text-[13px] font-semibold tracking-tight text-primary">
          Clipstash
        </h1>
        <span className="text-[12px] tabular-nums text-muted">{itemCount}</span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onTogglePause}
          aria-pressed={paused}
          aria-label={paused ? "Resume capture" : "Pause capture"}
          title={
            paused
              ? "Resume capture (Alt+Shift+P)"
              : "Pause capture (Alt+Shift+P)"
          }
          className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-150 ${
            paused
              ? "bg-warning-bg text-warning-text hover:bg-hover"
              : "text-secondary hover:bg-hover hover:text-primary"
          }`}>
          {paused ? (
            <PlayIcon className="h-3.5 w-3.5" />
          ) : (
            <PauseIcon className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          title="Settings"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-secondary transition-colors duration-150 hover:bg-hover hover:text-primary">
          <SettingsIcon className="h-3.5 w-3.5" />
        </button>

        <MoreMenu onClearAll={onClearAll} onStatusMessage={onStatusMessage} />
      </div>
    </header>
  )
}
