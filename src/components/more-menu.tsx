import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent
} from "react"

import {
  assertImportFileSize,
  buildExportPayload,
  downloadExportFile,
  formatImportSummary,
  parseExportFile,
  readFileAsText
} from "../services/clipboard-export-import"
import { useClipboardStore } from "../store/clipboard-store"
import { ExportIcon, ImportIcon, MoreIcon, TrashIcon } from "./icons"

interface MoreMenuProps {
  onClearAll: () => void
  onStatusMessage: (
    message: string,
    tone?: "info" | "success" | "error"
  ) => void
}

const MENU_ID = "clipstash-more-menu"

export function MoreMenu({ onClearAll, onStatusMessage }: MoreMenuProps) {
  const items = useClipboardStore((state) => state.items)
  const importClipboardItems = useClipboardStore(
    (state) => state.importClipboardItems
  )
  const [isOpen, setIsOpen] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerButtonRef = useRef<HTMLButtonElement>(null)
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const pendingFocusIndexRef = useRef<number | null>(null)

  const closeMenu = useCallback((restoreFocus: boolean) => {
    setIsOpen(false)
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerButtonRef.current?.focus()
      })
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      const enabledItems = menuItemRefs.current.filter(
        (el): el is HTMLButtonElement => el !== null && !el.disabled
      )
      const targetIndex = pendingFocusIndexRef.current ?? 0
      pendingFocusIndexRef.current = null
      const clampedIndex = Math.min(targetIndex, enabledItems.length - 1)
      enabledItems[Math.max(0, clampedIndex)]?.focus()
    }
  }, [isOpen])

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handlePointerDown)
    }

    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [closeMenu, isOpen])

  function handleTriggerClick() {
    if (isOpen) {
      closeMenu(false)
      return
    }
    pendingFocusIndexRef.current = 0
    setIsOpen(true)
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      pendingFocusIndexRef.current = 0
      setIsOpen(true)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      pendingFocusIndexRef.current = items.length > 0 ? 2 : 1
      setIsOpen(true)
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault()
      closeMenu(true)
    }
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const enabledItems = menuItemRefs.current.filter(
      (el): el is HTMLButtonElement => el !== null && !el.disabled
    )
    const count = enabledItems.length
    if (count === 0) return

    const activeElement = document.activeElement
    const currentIndex = enabledItems.findIndex((el) => el === activeElement)

    switch (event.key) {
      case "Escape":
        event.preventDefault()
        closeMenu(true)
        break
      case "ArrowDown": {
        event.preventDefault()
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % count
        enabledItems[nextIndex]?.focus()
        break
      }
      case "ArrowUp": {
        event.preventDefault()
        const prevIndex =
          currentIndex === -1 ? count - 1 : (currentIndex - 1 + count) % count
        enabledItems[prevIndex]?.focus()
        break
      }
      case "Home":
        event.preventDefault()
        enabledItems[0]?.focus()
        break
      case "End":
        event.preventDefault()
        enabledItems[count - 1]?.focus()
        break
      case "Tab":
        closeMenu(false)
        break
    }
  }

  function handleExport() {
    closeMenu(true)

    if (items.length === 0) {
      onStatusMessage("Nothing to export", "info")
      return
    }

    try {
      const payload = buildExportPayload(items)
      downloadExportFile(payload)
      onStatusMessage(
        `Exported ${payload.itemCount} item${payload.itemCount !== 1 ? "s" : ""}`,
        "success"
      )
    } catch {
      onStatusMessage("Export failed", "error")
    }
  }

  function handleImportClick() {
    closeMenu(false)
    fileInputRef.current?.click()
  }

  function handleClearAllClick() {
    closeMenu(true)
    onClearAll()
  }

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    event.target.value = ""

    if (!file.name.toLowerCase().endsWith(".json")) {
      onStatusMessage("Please select a .json file", "error")
      return
    }

    setIsImporting(true)

    try {
      assertImportFileSize(file.size)
      const text = await readFileAsText(file)
      const parsed = parseExportFile(text)
      const summary = await importClipboardItems(parsed)
      onStatusMessage(
        formatImportSummary(summary),
        summary.imported > 0 ? "success" : "info"
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : "Import failed"
      onStatusMessage(message, "error")
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        ref={triggerButtonRef}
        type="button"
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        disabled={isImporting}
        aria-label="More actions"
        title="More actions"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={MENU_ID}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-secondary transition-colors duration-150 hover:bg-hover hover:text-primary disabled:opacity-50">
        {isImporting ? (
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
        ) : (
          <MoreIcon className="h-4 w-4" />
        )}
      </button>

      {isOpen ? (
        <div
          id={MENU_ID}
          role="menu"
          aria-label="Clipboard history actions"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-[calc(100%+4px)] z-30 w-44 rounded-lg border border-border-subtle bg-surface p-1 shadow-md">
          <button
            ref={(el) => {
              menuItemRefs.current[0] = el
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={handleExport}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] font-medium text-primary transition-colors duration-150 hover:bg-hover focus:bg-hover">
            <ExportIcon className="h-3.5 w-3.5 text-secondary" />
            Export history
          </button>
          <button
            ref={(el) => {
              menuItemRefs.current[1] = el
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={handleImportClick}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] font-medium text-primary transition-colors duration-150 hover:bg-hover focus:bg-hover">
            <ImportIcon className="h-3.5 w-3.5 text-secondary" />
            Import history
          </button>
          <div className="my-1 h-px bg-border-subtle" role="separator" />
          <button
            ref={(el) => {
              menuItemRefs.current[2] = el
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={items.length === 0}
            onClick={handleClearAllClick}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] font-medium text-danger-text transition-colors duration-150 hover:bg-danger-soft focus:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-40">
            <TrashIcon className="h-3.5 w-3.5" />
            Clear all
          </button>
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFileSelected}
        aria-hidden="true"
      />
    </div>
  )
}
