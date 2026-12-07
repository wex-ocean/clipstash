interface EmptyStateProps {
  hasSearch: boolean
  pinnedOnly: boolean
  onClearSearch: () => void
}

export function EmptyState({
  hasSearch,
  pinnedOnly,
  onClearSearch
}: EmptyStateProps) {
  if (hasSearch) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-[13px] font-medium text-primary">
          No matching items
        </p>
        <p className="mt-1 text-[12px] text-muted">
          Try a different keyword or clear your filter.
        </p>
        <button
          type="button"
          onClick={onClearSearch}
          className="mt-3 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-[12px] font-medium text-primary transition-colors duration-150 hover:bg-hover">
          Clear search
        </button>
      </div>
    )
  }

  if (pinnedOnly) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-[13px] font-medium text-primary">No pinned items</p>
        <p className="mt-1 text-[12px] text-muted">
          Pin snippets to keep them at the top.
        </p>
      </div>
    )
  }

  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[13px] font-medium text-primary">
        No clipboard history yet
      </p>
      <p className="mt-1 text-[12px] text-muted">
        Copy text on any web page and it will appear here.
      </p>
    </div>
  )
}
