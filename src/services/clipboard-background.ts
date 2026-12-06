import {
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
  const removedIds = await pruneClipboardHistoryOnInit()
  if (removedIds.length > 0) {
    broadcastClipboardChanged()
  }
}

export async function handleClipboardCapture(
  message: ClipboardCaptureMessage
): Promise<ClipboardCaptureResponse> {
  const validated = validateCapturePayload(message?.payload)
  if (validated.ok === false) {
    return {
      success: false,
      duplicate: false,
      error: validated.error
    }
  }

  try {
    const { item, duplicate } = await captureClipboardText(validated.value)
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
  message: ClipboardRequestMessage
): Promise<ClipboardResponseMessage> {
  try {
    switch (message.type) {
      case "clipboard/capture":
        return await handleClipboardCapture(message)

      case "clipboard/toggle-pin": {
        const id = message.payload?.id
        if (typeof id !== "string" || id.length === 0) {
          return { success: false, error: "Invalid item id" }
        }
        const item = await toggleClipboardItemPin(id)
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
        const summary = await importClipboardItemRecords(payload)
        broadcastClipboardChanged()
        return { success: true, summary }
      }
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "unknown error"
    }
  }
}
