import type { ClipboardCaptureMessage, ClipboardCaptureResponse } from "../shared/clipboard-messages"
import { MAX_ITEM_CONTENT_CHARS } from "../shared/limits"

export const config = {
  matches: ["<all_urls>"],
  all_frames: false,
  run_at: "document_idle"
}

const MAX_DUPLICATE_WINDOW_MS = 500
let lastSentText = ""
let lastSentAt = 0

function extractCopyText(event: ClipboardEvent): string | null {
  const fromEvent = event.clipboardData?.getData("text/plain")
  if (fromEvent && fromEvent.trim()) {
    return fromEvent
  }

  const selection = window.getSelection()?.toString()
  return selection && selection.trim() ? selection : null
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
  })
}

function handleCopy(event: ClipboardEvent) {
  const text = extractCopyText(event)
  if (
    !text ||
    text.length > MAX_ITEM_CONTENT_CHARS ||
    !shouldSendCapture(text)
  ) {
    return
  }

  sendClipboardCapture(text).catch(() => {
    // Fail silently in the content script; the background worker will log if needed.
  })
}

document.addEventListener("copy", handleCopy, true)
