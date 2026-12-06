import {
  applyHistoryLimit,
  captureClipboardText,
  clearClipboardItemRecords,
  deleteClipboardItemRecord,
  importClipboardItemRecords,
  pruneClipboardHistoryOnInit,
  toggleClipboardItemPin
} from "../db/clipboard-repository"
import { openDatabase } from "../db/clipstash-db"
import type {
  ClipboardCaptureMessage,
  ClipboardCaptureResponse,
  ClipboardChangedMessage,
  ClipboardRequestMessage,
  ClipboardResponseMessage
} from "../shared/clipboard-messages"
import { validateCapturePayload } from "../shared/clipboard-validation"
import type { ClipstashSettings } from "../shared/settings"
import { isSiteExcluded } from "../shared/site-exclusion"
import { loadSettings, saveSettings } from "./settings-storage"

function syncActionBadge(paused: boolean): void {
  if (typeof chrome === "undefined" || !chrome.action?.setBadgeText) {
    return
  }

  try {
    chrome.action.setBadgeText({ text: paused ? "OFF" : "" })
    if (paused && chrome.action.setBadgeBackgroundColor) {
      chrome.action.setBadgeBackgroundColor({ color: "#FF5C8A" })
    }
  } catch {
    // Ignore badge sync errors.
  }
}

function broadcastClipboardChanged(): void {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return
  }

  const message: ClipboardChangedMessage = { type: "clipboard/changed" }
  try {
    chrome.runtime.sendMessage(message, () => {
      void chrome.runtime.lastError
    })
  } catch {
    // Ignore when no extension pages are listening.
  }
}

export async function initializeClipboardBackground(): Promise<void> {
  await openDatabase()
  const settings = await loadSettings()
  syncActionBadge(settings.paused)
  const removedIds = await pruneClipboardHistoryOnInit(settings.historyLimit)
  if (removedIds.length > 0) {
    broadcastClipboardChanged()
  }
}

export async function togglePauseFromCommand(): Promise<ClipstashSettings> {
  const current = await loadSettings()
  const next = await saveSettings({ paused: !current.paused })
  syncActionBadge(next.paused)
  return next
}

export async function openOnboardingIfNeeded(): Promise<void> {
  const settings = await loadSettings()
  if (settings.hasSeenOnboarding) {
    return
  }

  if (typeof chrome === "undefined" || !chrome.tabs?.create) {
    return
  }

  await chrome.tabs.create({
    url: chrome.runtime.getURL("options.html?welcome=1")
  })
}

export async function handleClipboardCapture(
  message: ClipboardCaptureMessage,
  senderUrl?: string
): Promise<ClipboardCaptureResponse> {
  try {
    const settings = await loadSettings()
    if (settings.paused) {
      return {
        success: false,
        duplicate: false,
        error: "Capture is paused"
      }
    }

    const validated = validateCapturePayload(message?.payload)
    if (validated.ok === false) {
      return {
        success: false,
        duplicate: false,
        error: validated.error
      }
    }

    if (
      isSiteExcluded(senderUrl, settings.excludedSites) ||
      isSiteExcluded(validated.value.source, settings.excludedSites)
    ) {
      return {
        success: false,
        duplicate: false,
        error: "Site is excluded"
      }
    }

    const effectiveSource = settings.dontStoreSourceUrls
      ? undefined
      : validated.value.source

    const { item, duplicate } = await captureClipboardText(
      { content: validated.value.content, source: effectiveSource },
      settings.historyLimit,
      settings.dontStoreSourceUrls
    )
    broadcastClipboardChanged()

    return {
      success: true,
      duplicate,
      itemId: item.id
    }
  } catch (error) {
    return {
      success: false,
      duplicate: false,
      error: error instanceof Error ? error.message : "unknown error"
    }
  }
}

export async function handleClipboardMessage(
  message: ClipboardRequestMessage,
  senderUrl?: string
): Promise<ClipboardResponseMessage> {
  try {
    switch (message.type) {
      case "clipboard/capture":
        return await handleClipboardCapture(message, senderUrl)

      case "clipboard/toggle-pin": {
        const id = message.payload?.id
        if (typeof id !== "string" || id.length === 0) {
          return { success: false, error: "Invalid item id" }
        }
        const settings = await loadSettings()
        const item = await toggleClipboardItemPin(id, settings.historyLimit)
        broadcastClipboardChanged()
        return { success: true, item }
      }

      case "clipboard/delete": {
        const id = message.payload?.id
        if (typeof id !== "string" || id.length === 0) {
          return { success: false, error: "Invalid item id" }
        }
        await deleteClipboardItemRecord(id)
        broadcastClipboardChanged()
        return { success: true }
      }

      case "clipboard/clear":
        await clearClipboardItemRecords()
        broadcastClipboardChanged()
        return { success: true }

      case "clipboard/import": {
        const payload = message.payload
        if (
          typeof payload !== "object" ||
          payload === null ||
          typeof payload.version !== "number" ||
          !Number.isInteger(payload.version) ||
          payload.version < 1 ||
          !Array.isArray(payload.items)
        ) {
          return { success: false, error: "Invalid import payload" }
        }
        const settings = await loadSettings()
        const summary = await importClipboardItemRecords(
          payload,
          settings.historyLimit
        )
        broadcastClipboardChanged()
        return { success: true, summary }
      }

      case "clipboard/update-settings": {
        const payload = message.payload
        if (
          typeof payload !== "object" ||
          payload === null ||
          Array.isArray(payload)
        ) {
          return { success: false, error: "Invalid settings payload" }
        }
        const nextSettings = await saveSettings(payload)
        syncActionBadge(nextSettings.paused)
        const removedIds = await applyHistoryLimit(nextSettings.historyLimit)
        if (removedIds.length > 0) {
          broadcastClipboardChanged()
        }
        return {
          success: true,
          settings: nextSettings,
          prunedCount: removedIds.length
        }
      }
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "unknown error"
    }
  }
}
