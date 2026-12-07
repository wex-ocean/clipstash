import { useState, type KeyboardEvent } from "react"

import type { ClipboardItem } from "../types/clipboard"
import {
  extractSourceDomain,
  formatFullTimestamp,
  formatRelativeTime,
  isCodeLikeText,
  isExpandableText
} from "../utils/clipboard-display"
import { CheckIcon, ChevronDownIcon, PinIcon } from "./icons"
import { RowActions } from "./row-actions"

interface ClipboardRowProps {
  item: ClipboardItem
  isSelected: boolean
  isTabStop: boolean
  isCopying: boolean
  isRecentlyCopied: boolean
  rowRef: (el: HTMLDivElement | null) => void
  onSelect: (id: string) => void
  onCopy: (item: ClipboardItem) => Promise<void>
  onPin: (id: string) => void
  onDelete: (id: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
}

function getItemLabel(item: ClipboardItem): string {
  if (item.type === "text") {
    return item.content
  }
  if (item.type === "image") {
    return item.altText || "Image clipboard item"
  }
  return item.rawData || "Clipboard item"
}

export function ClipboardRow({
  item,
  isSelected,
  isTabStop,
  isCopying,
  isRecentlyCopied,
  rowRef,
  onSelect,
  onCopy,
  onPin,
  onDelete,
  onKeyDown
}: ClipboardRowProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const label = getItemLabel(item)
  const isCode = isCodeLikeText(label)
  const expandable = isExpandableText(label)
  const domain = extractSourceDomain(item.source)

  function handleRowClick() {
    onSelect(item.id)
    if (item.type === "text") {
      void onCopy(item)
    }
  }

  return (
    <div
      ref={rowRef}
      role="option"
      aria-selected={isSelected}
      tabIndex={isTabStop ? 0 : -1}
      onClick={handleRowClick}
      onFocus={() => onSelect(item.id)}
      onKeyDown={onKeyDown}
      className={`group relative cursor-pointer border-b border-border-subtle px-3 py-2 transition-colors duration-150 focus-visible:outline-offset-[-2px] ${
        isSelected ? "bg-selected" : "bg-canvas hover:bg-hover"
      }`}>
      <p
        className={`whitespace-pre-wrap break-words pr-2 text-primary ${
          isExpanded ? "" : "line-clamp-2"
        } ${
          isCode
            ? "font-mono text-[12px] leading-[17px]"
            : "text-[13px] leading-[18px]"
        }`}>
        {label}
      </p>

      <div className="mt-1 flex items-center justify-between gap-2 text-[12px] leading-4 text-muted">
        <div className="flex min-w-0 items-center gap-1.5">
          {item.pinned ? (
            <span title="Pinned" aria-label="Pinned" className="shrink-0">
              <PinIcon className="h-3 w-3 text-accent-text" />
            </span>
          ) : null}
          <span
            title={formatFullTimestamp(item.createdAt)}
            className="shrink-0">
            {formatRelativeTime(item.createdAt)}
          </span>
          {domain ? (
            <>
              <span aria-hidden="true">·</span>
              <span title={item.source} className="truncate">
                {domain}
              </span>
            </>
          ) : null}
          {isRecentlyCopied ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-success-text">
              <CheckIcon className="h-3 w-3" />
              Copied
            </span>
          ) : null}
        </div>

        {expandable ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              setIsExpanded((current) => !current)
            }}
            aria-expanded={isExpanded}
            className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[11px] font-medium text-secondary transition-colors duration-150 hover:bg-subtle hover:text-primary">
            <span>{isExpanded ? "Less" : "More"}</span>
            <ChevronDownIcon
              className={`h-3 w-3 transition-transform duration-150 ${
                isExpanded ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : null}
      </div>

      <RowActions
        pinned={item.pinned}
        canCopy={item.type === "text"}
        isCopying={isCopying}
        isSelected={isSelected}
        onPin={() => onPin(item.id)}
        onCopy={() => {
          void onCopy(item)
        }}
        onDelete={() => onDelete(item.id)}
      />
    </div>
  )
}
