import type { PlasmoCSConfig } from "plasmo"

import { loadSettings, subscribeToSettings } from "../services/settings-storage"
import { extractCopyTextFromEvent } from "../shared/capture-helpers"
import { CLIPSTASH_WRITE_TEXT_EVENT } from "../shared/clipboard-events"
import type {
  ClipboardCaptureMessage,
  ClipboardCaptureResponse
} from "../shared/clipboard-messages"
import { MAX_ITEM_CONTENT_CHARS } from "../shared/limits"
import { isSiteExcluded } from "../shared/site-exclusion"

export const config: PlasmoCSConfig = {
  matches: ["http://*/*", "https://*/*"],
  all_frames: false,
  run_at: "document_idle"
}

const INIT_FLAG = "__clipstashCaptureInitialized__"
const MAX_DUPLICATE_WINDOW_MS = 500
let lastSentText = ""
let lastSentAt = 0
let cachedSettings: { paused: boolean; excludedSites: string[] } = {
  paused: false,
  excludedSites: []
}

function isCaptureDisabledHere(): boolean {
  return (
    cachedSettings.paused ||
    isSiteExcluded(window.location.href, cachedSettings.excludedSites)
  )
}

function shouldSendCapture(text: string): boolean {
  const now = Date.now()
  if (text === lastSentText && now - lastSentAt < MAX_DUPLICATE_WINDOW_MS) {
    return false
  }

  lastSentText = text
  lastSentAt = now
  return true
}

async function sendClipboardCapture(text: string) {
  const message: ClipboardCaptureMessage = {
    type: "clipboard/capture",
    payload: {
      content: text,
      source: window.location.href
    }
  }

  return new Promise<ClipboardCaptureResponse>((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          resolve({
            success: false,
            duplicate: false,
            error: chrome.runtime.lastError.message
          })
          return
        }

        resolve(response as ClipboardCaptureResponse)
      })
    } catch (error) {
      resolve({
        success: false,
        duplicate: false,
        error: error instanceof Error ? error.message : "sendMessage failed"
      })
    }
  })
}

function captureText(text: string | null) {
  if (
    !text ||
    text.trim().length === 0 ||
    text.length > MAX_ITEM_CONTENT_CHARS ||
    !shouldSendCapture(text)
  ) {
    return
  }

  sendClipboardCapture(text).catch(() => {
    // Fail silently in the content script; the background worker will log if needed.
  })
}

function handleCopy(event: ClipboardEvent) {
  if (isCaptureDisabledHere()) {
    return
  }
  captureText(extractCopyTextFromEvent(event))
}

function handleWriteTextEvent(event: Event) {
  if (isCaptureDisabledHere()) {
    return
  }
  const detail = (event as CustomEvent<unknown>).detail
  if (typeof detail === "string") {
    captureText(detail)
  }
}

const globalRecord = globalThis as unknown as Record<string, unknown>
if (!globalRecord[INIT_FLAG]) {
  globalRecord[INIT_FLAG] = true
  loadSettings()
    .then((settings) => {
      cachedSettings = {
        paused: settings.paused,
        excludedSites: settings.excludedSites
      }
    })
    .catch(() => {})
  subscribeToSettings((settings) => {
    cachedSettings = {
      paused: settings.paused,
      excludedSites: settings.excludedSites
    }
  })
  document.addEventListener("copy", handleCopy, true)
  window.addEventListener(CLIPSTASH_WRITE_TEXT_EVENT, handleWriteTextEvent)
}
