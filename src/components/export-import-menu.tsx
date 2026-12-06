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
import { ExportIcon, ImportIcon, MoreIcon } from "./icons"

interface ExportImportMenuProps {
  onStatusMessage: (
    message: string,
    tone?: "info" | "success" | "error"
  ) => void
}

const MENU_ID = "clipstash-actions-menu"

export function ExportImportMenu({ onStatusMessage }: ExportImportMenuProps) {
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
      const targetIndex = pendingFocusIndexRef.current ?? 0
      pendingFocusIndexRef.current = null
      menuItemRefs.current[targetIndex]?.focus()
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
      pendingFocusIndexRef.current = 1
      setIsOpen(true)
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault()
      closeMenu(true)
    }
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const itemsList = menuItemRefs.current.filter(
      (el): el is HTMLButtonElement => el !== null
    )
    const count = itemsList.length
    if (count === 0) return

    const activeElement = document.activeElement
    const currentIndex = itemsList.findIndex((el) => el === activeElement)

    switch (event.key) {
      case "Escape":
        event.preventDefault()
        closeMenu(true)
        break
      case "ArrowDown": {
        event.preventDefault()
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % count
        itemsList[nextIndex]?.focus()
        break
      }
      case "ArrowUp": {
        event.preventDefault()
        const prevIndex =
          currentIndex === -1 ? count - 1 : (currentIndex - 1 + count) % count
        itemsList[prevIndex]?.focus()
        break
      }
      case "Home":
        event.preventDefault()
        itemsList[0]?.focus()
        break
      case "End":
        event.preventDefault()
        itemsList[count - 1]?.focus()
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
        className="inline-flex items-center gap-2 rounded-full border border-[#4DA3FF]/20 bg-[#14101E] px-4 py-2 text-[12px] font-semibold text-[#DDE9FF] transition duration-200 hover:border-[#6BCBFF]/30 hover:bg-[#1A1134] disabled:opacity-60"
        aria-label="Export or import clipboard history"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={MENU_ID}>
        {isImporting ? (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/50 border-t-transparent" />
            Importing…
          </span>
        ) : (
          <>
            <MoreIcon className="h-4 w-4 text-[#4DA3FF]" />
            Actions
          </>
        )}
      </button>

      {isOpen && (
        <div
          id={MENU_ID}
          role="menu"
          aria-label="Clipboard history actions"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-[calc(100%+0.75rem)] z-20 w-56 overflow-hidden rounded-[20px] border border-white/10 bg-[#0E0C16]/95 p-1.5 shadow-[0_24px_70px_rgba(0,0,0,0.35)] backdrop-blur-xl">
          <button
            ref={(el) => {
              menuItemRefs.current[0] = el
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={handleExport}
            className="flex w-full items-center gap-2 rounded-[16px] px-4 py-3 text-left text-[13px] font-semibold text-slate-200 transition duration-200 hover:bg-white/5 focus:bg-white/5">
            <ExportIcon className="h-4 w-4 text-[#6BCBFF]" />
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
            className="mt-1 flex w-full items-center gap-2 rounded-[16px] px-4 py-3 text-left text-[13px] font-semibold text-slate-200 transition duration-200 hover:bg-white/5 focus:bg-white/5">
            <ImportIcon className="h-4 w-4 text-[#4DA3FF]" />
            Import history
          </button>
        </div>
      )}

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
