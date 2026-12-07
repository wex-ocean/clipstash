import type { ChangeEvent, KeyboardEvent, RefObject } from "react"

import { CloseIcon, SearchIcon } from "./icons"

export type FilterTab = "all" | "pinned"

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  activeTab: FilterTab
  onTabChange: (tab: FilterTab) => void
  pinnedCount: number
  shownCount: number
  inputRef: RefObject<HTMLInputElement | null>
  onInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
}

export function SearchBar({
  value,
  onChange,
  activeTab,
  onTabChange,
  pinnedCount,
  shownCount,
  inputRef,
  onInputKeyDown
}: SearchBarProps) {
  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.value)
  }

  return (
    <div className="shrink-0 space-y-2 border-b border-border-subtle bg-canvas px-3 py-2">
      <div className="flex h-8 items-center gap-2 rounded-md border border-border-subtle bg-surface px-2.5 transition-colors duration-150 focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
        <SearchIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
        <input
          ref={inputRef}
          type="search"
          value={value}
          onChange={handleInput}
          onKeyDown={onInputKeyDown}
          placeholder="Search history..."
          aria-label="Search clipboard history"
          className="w-full bg-transparent text-[13px] text-primary placeholder:text-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              onChange("")
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
            title="Clear search"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted transition-colors duration-150 hover:bg-hover hover:text-primary">
            <CloseIcon className="h-3 w-3" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="shrink-0 rounded border border-border-subtle px-1 py-0.5 text-[10px] leading-none text-muted">
            /
          </kbd>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filter clipboard history"
          className="inline-flex rounded-md bg-subtle p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            onClick={() => onTabChange("all")}
            className={`rounded-[5px] px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 ${
              activeTab === "all"
                ? "bg-surface text-primary shadow-sm"
                : "text-secondary hover:text-primary"
            }`}>
            All
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "pinned"}
            onClick={() => onTabChange("pinned")}
            className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 ${
              activeTab === "pinned"
                ? "bg-surface text-primary shadow-sm"
                : "text-secondary hover:text-primary"
            }`}>
            <span>Pinned</span>
            {pinnedCount > 0 ? (
              <span className="tabular-nums text-[11px] text-muted">
                {pinnedCount}
              </span>
            ) : null}
          </button>
        </div>

        <span className="text-[11px] tabular-nums text-muted">
          {shownCount} shown
        </span>
      </div>
    </div>
  )
}
