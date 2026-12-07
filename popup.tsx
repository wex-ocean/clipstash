import { liveQuery } from "dexie"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent
} from "react"

import { ClipboardRow } from "./src/components/clipboard-row"
import { EmptyState } from "./src/components/empty-state"
import { Header } from "./src/components/popup-header"
import { SearchBar, type FilterTab } from "./src/components/search-bar"
import { listClipboardItems } from "./src/db/clipboard-repository"
import { updateSettingsViaBackground } from "./src/services/settings-client"
import {
  loadSettings,
  subscribeToSettings
} from "./src/services/settings-storage"
import { DEFAULT_SETTINGS, type ClipstashSettings } from "./src/shared/settings"
import { useClipboardStore } from "./src/store/clipboard-store"

import "./src/styles/globals.css"

import type { ClipboardItem } from "./src/types/clipboard"
import { groupClipboardItems } from "./src/utils/clipboard-display"
import {
  copyTextToClipboard,
  getClipboardSearchText
} from "./src/utils/clipboard-utils"

function IndexPopup() {
  const items = useClipboardStore((state) => state.items)
  const setItems = useClipboardStore((state) => state.setItems)
  const loadClipboardItems = useClipboardStore(
    (state) => state.loadClipboardItems
  )
  const deleteClipboardItem = useClipboardStore(
    (state) => state.deleteClipboardItem
  )
  const toggleClipboardItemPin = useClipboardStore(
    (state) => state.toggleClipboardItemPin
  )
  const clearClipboardItems = useClipboardStore(
    (state) => state.clearClipboardItems
  )

  const [settings, setSettings] = useState<ClipstashSettings>(DEFAULT_SETTINGS)
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [activeTab, setActiveTab] = useState<FilterTab>("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [copyingId, setCopyingId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<"info" | "success" | "error">(
    "info"
  )

  const toastTimerRef = useRef<number | null>(null)
  const copiedTimerRef = useRef<number | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const showToast = useCallback(
    (message: string, tone: "info" | "success" | "error" = "info") => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
      }

      setStatusMessage(message)
      setStatusTone(tone)
      toastTimerRef.current = window.setTimeout(
        () => {
          setStatusMessage(null)
        },
        Math.min(5000, Math.max(2000, message.length * 55))
      )
    },
    []
  )

  useEffect(() => {
    let active = true

    loadSettings()
      .then((loaded) => {
        if (!active) return
        setSettings(loaded)
        setSettingsLoaded(true)
      })
      .catch(() => {
        if (!active) return
        setSettingsLoaded(true)
      })

    const unsubscribeSettings = subscribeToSettings((updated) => {
      setSettings(updated)
    })

    const subscription = liveQuery(() => listClipboardItems()).subscribe({
      next: (nextItems) => {
        setItems(nextItems)
      },
      error: () => {
        showToast("Unable to load clipboard history", "error")
      }
    })

    const hasRuntimeListener =
      typeof chrome !== "undefined" && Boolean(chrome.runtime?.onMessage)

    const handleRuntimeMessage = (message: unknown) => {
      if (
        typeof message === "object" &&
        message !== null &&
        (message as { type?: unknown }).type === "clipboard/changed"
      ) {
        loadClipboardItems().catch(() => {})
      }
    }

    if (hasRuntimeListener) {
      chrome.runtime.onMessage.addListener(handleRuntimeMessage)
    }

    return () => {
      active = false
      unsubscribeSettings()
      subscription.unsubscribe()
      if (hasRuntimeListener) {
        chrome.runtime.onMessage.removeListener(handleRuntimeMessage)
      }
    }
  }, [loadClipboardItems, setItems, showToast])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
      }
      if (copiedTimerRef.current) {
        window.clearTimeout(copiedTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toUpperCase()
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) {
        return
      }
      event.preventDefault()
      searchInputRef.current?.focus()
    }

    window.addEventListener("keydown", handleGlobalKeyDown)
    return () => window.removeEventListener("keydown", handleGlobalKeyDown)
  }, [])

  const pinnedTotalCount = useMemo(
    () => items.filter((item) => item.pinned).length,
    [items]
  )

  const filteredItems = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase()
    return items.filter((item) => {
      const matchesSearch =
        normalized.length === 0 ||
        getClipboardSearchText(item).includes(normalized)
      const matchesTab = activeTab === "all" || item.pinned
      return matchesSearch && matchesTab
    })
  }, [items, searchTerm, activeTab])

  const groups = useMemo(
    () => groupClipboardItems(filteredItems),
    [filteredItems]
  )

  const orderedVisibleItems = useMemo(
    () => groups.flatMap((group) => group.items),
    [groups]
  )

  const effectiveSelectedId = useMemo(() => {
    if (
      selectedId &&
      orderedVisibleItems.some((item) => item.id === selectedId)
    ) {
      return selectedId
    }
    return orderedVisibleItems[0]?.id ?? null
  }, [orderedVisibleItems, selectedId])

  function focusRowByIndex(index: number) {
    const targetItem = orderedVisibleItems[index]
    if (!targetItem) return
    setSelectedId(targetItem.id)
    rowRefs.current[targetItem.id]?.focus()
  }

  function openOptionsPage() {
    if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage()
    }
  }

  async function handlePauseToggle() {
    try {
      const { settings: updated } = await updateSettingsViaBackground({
        paused: !settings.paused
      })
      setSettings(updated)
      showToast(
        updated.paused
          ? "Clipboard capture paused"
          : "Clipboard capture resumed",
        "info"
      )
    } catch {
      showToast("Unable to update capture state", "error")
    }
  }

  async function handleDismissOnboarding() {
    try {
      const { settings: updated } = await updateSettingsViaBackground({
        hasSeenOnboarding: true
      })
      setSettings(updated)
    } catch {
      showToast("Unable to dismiss notice", "error")
    }
  }

  async function handleCopy(item: ClipboardItem) {
    if (item.type !== "text") {
      return
    }

    setCopyingId(item.id)

    try {
      await copyTextToClipboard(item.content)
      setCopiedId(item.id)
      if (copiedTimerRef.current) {
        window.clearTimeout(copiedTimerRef.current)
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedId((current) => (current === item.id ? null : current))
      }, 1400)
    } catch {
      showToast("Copy failed", "error")
    } finally {
      setCopyingId(null)
    }
  }

  function handleDelete(id: string) {
    const currentIndex = orderedVisibleItems.findIndex((item) => item.id === id)
    const fallbackItem =
      orderedVisibleItems[currentIndex + 1] ??
      orderedVisibleItems[currentIndex - 1]

    deleteClipboardItem(id)
      .then(() => {
        if (fallbackItem) {
          setSelectedId(fallbackItem.id)
          window.requestAnimationFrame(() => {
            rowRefs.current[fallbackItem.id]?.focus()
          })
        } else {
          setSelectedId(null)
        }
      })
      .catch(() => {
        showToast("Unable to delete item", "error")
      })
  }

  function handlePinToggle(id: string) {
    toggleClipboardItemPin(id).catch(() => {
      showToast("Unable to update pin state", "error")
    })
  }

  function handleClearAll() {
    const confirmed = window.confirm(
      "Clear all clipboard history? This cannot be undone."
    )
    if (!confirmed) {
      return
    }

    clearClipboardItems()
      .then(() => {
        setSelectedId(null)
      })
      .catch(() => {
        showToast("Unable to clear history", "error")
      })
  }

  function handleSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && orderedVisibleItems.length > 0) {
      event.preventDefault()
      focusRowByIndex(0)
    } else if (event.key === "Escape" && searchTerm.length > 0) {
      event.preventDefault()
      setSearchTerm("")
    }
  }

  function handleRowKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>,
    item: ClipboardItem
  ) {
    const index = orderedVisibleItems.findIndex((entry) => entry.id === item.id)
    if (index === -1) return

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault()
        if (index + 1 < orderedVisibleItems.length) {
          focusRowByIndex(index + 1)
        }
        break
      case "ArrowUp":
        event.preventDefault()
        if (index > 0) {
          focusRowByIndex(index - 1)
        } else {
          searchInputRef.current?.focus()
        }
        break
      case "Home":
        event.preventDefault()
        focusRowByIndex(0)
        break
      case "End":
        event.preventDefault()
        focusRowByIndex(orderedVisibleItems.length - 1)
        break
      case "Enter":
        event.preventDefault()
        if (item.type === "text") {
          void handleCopy(item)
        }
        break
      case "Delete":
      case "Backspace":
        event.preventDefault()
        handleDelete(item.id)
        break
      case "p":
      case "P":
        event.preventDefault()
        handlePinToggle(item.id)
        break
    }
  }

  return (
    <div className="relative flex max-h-[600px] min-h-[380px] w-[380px] flex-col overflow-hidden bg-canvas text-primary">
      <Header
        itemCount={items.length}
        paused={settings.paused}
        onTogglePause={handlePauseToggle}
        onOpenSettings={openOptionsPage}
        onClearAll={handleClearAll}
        onStatusMessage={showToast}
      />

      {settings.paused ? (
        <div
          role="status"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-warning-border bg-warning-bg px-3 py-1.5 text-[12px] text-warning-text">
          <span>Capture paused</span>
          <button
            type="button"
            onClick={handlePauseToggle}
            className="font-medium underline-offset-2 hover:underline">
            Resume
          </button>
        </div>
      ) : null}

      {settingsLoaded && !settings.hasSeenOnboarding ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface px-3 py-1.5 text-[12px] text-secondary">
          <span className="truncate">Stored locally · Passwords skipped</span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openOptionsPage}
              className="font-medium text-accent-text hover:underline">
              Settings
            </button>
            <button
              type="button"
              onClick={handleDismissOnboarding}
              className="text-muted hover:text-primary">
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <SearchBar
        value={searchTerm}
        onChange={setSearchTerm}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pinnedCount={pinnedTotalCount}
        shownCount={filteredItems.length}
        inputRef={searchInputRef}
        onInputKeyDown={handleSearchKeyDown}
      />

      <main
        className="flex-1 overflow-y-auto"
        role="listbox"
        aria-label="Clipboard history items">
        {orderedVisibleItems.length === 0 ? (
          <EmptyState
            hasSearch={searchTerm.trim().length > 0}
            pinnedOnly={activeTab === "pinned"}
            onClearSearch={() => {
              setSearchTerm("")
              searchInputRef.current?.focus()
            }}
          />
        ) : (
          groups.map((group) => (
            <section key={group.id} aria-label={group.label}>
              <h2 className="sticky top-0 z-[1] border-b border-border-subtle bg-canvas px-3 py-1 text-[11px] font-medium text-muted">
                {group.label}
              </h2>
              {group.items.map((item) => (
                <ClipboardRow
                  key={item.id}
                  item={item}
                  isSelected={selectedId === item.id}
                  isTabStop={effectiveSelectedId === item.id}
                  isCopying={copyingId === item.id}
                  isRecentlyCopied={copiedId === item.id}
                  rowRef={(el) => {
                    rowRefs.current[item.id] = el
                  }}
                  onSelect={setSelectedId}
                  onCopy={handleCopy}
                  onPin={handlePinToggle}
                  onDelete={handleDelete}
                  onKeyDown={(event) => handleRowKeyDown(event, item)}
                />
              ))}
            </section>
          ))
        )}
      </main>

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none absolute bottom-10 left-3 right-3 z-20 rounded-md border px-3 py-1.5 text-[12px] shadow-md ${
            statusTone === "error"
              ? "border-danger bg-surface text-danger-text"
              : statusTone === "success"
                ? "border-border-strong bg-surface text-success-text"
                : "border-border-strong bg-surface text-primary"
          }`}>
          {statusMessage}
        </div>
      ) : null}

      <footer className="flex h-8 shrink-0 items-center justify-between border-t border-border-subtle bg-surface px-3 text-[12px] text-muted">
        <span>Stored locally</span>
        <button
          type="button"
          onClick={openOptionsPage}
          className="font-medium text-secondary transition-colors duration-150 hover:text-primary">
          Settings
        </button>
      </footer>
    </div>
  )
}

export default IndexPopup
