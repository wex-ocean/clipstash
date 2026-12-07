import { CopyIcon, PinIcon, TrashIcon } from "./icons"

interface RowActionsProps {
  pinned: boolean
  canCopy: boolean
  isCopying: boolean
  isSelected: boolean
  onPin: () => void
  onCopy: () => void
  onDelete: () => void
}

export function RowActions({
  pinned,
  canCopy,
  isCopying,
  isSelected,
  onPin,
  onCopy,
  onDelete
}: RowActionsProps) {
  return (
    <div
      className={`absolute right-2 top-1.5 z-[2] flex items-center gap-0.5 rounded-md border border-border-subtle px-0.5 py-0.5 transition-opacity duration-150 ${
        isSelected
          ? "pointer-events-auto bg-selected opacity-100"
          : "pointer-events-none bg-hover opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      }`}>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onPin()
        }}
        aria-label={pinned ? "Unpin item" : "Pin item"}
        title={pinned ? "Unpin (P)" : "Pin (P)"}
        className={`inline-flex h-6 w-6 items-center justify-center rounded transition-colors duration-150 ${
          pinned
            ? "text-accent-text hover:bg-subtle"
            : "text-secondary hover:bg-subtle hover:text-primary"
        }`}>
        <PinIcon className="h-3.5 w-3.5" />
      </button>

      {canCopy ? (
        <button
          type="button"
          disabled={isCopying}
          onClick={(event) => {
            event.stopPropagation()
            onCopy()
          }}
          aria-label="Copy item"
          title="Copy (Enter)"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-secondary transition-colors duration-150 hover:bg-subtle hover:text-primary disabled:opacity-50">
          <CopyIcon className="h-3.5 w-3.5" />
        </button>
      ) : null}

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onDelete()
        }}
        aria-label="Delete item"
        title="Delete (Del)"
        className="inline-flex h-6 w-6 items-center justify-center rounded text-secondary transition-colors duration-150 hover:bg-danger-soft hover:text-danger-text">
        <TrashIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
