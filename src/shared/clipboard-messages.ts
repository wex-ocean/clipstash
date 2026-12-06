import type {
  ImportSummary,
  ParsedImportFile
} from "../services/clipboard-export-import"
import type { ClipboardItem } from "../types/clipboard"
import type { ClipstashSettings } from "./settings"

export type ClipboardCapturePayload = {
  content: string
  source?: string
}

export type ClipboardCaptureMessage = {
  type: "clipboard/capture"
  payload: ClipboardCapturePayload
}

export type ClipboardCaptureResponse = {
  success: boolean
  duplicate: boolean
  itemId?: string
  error?: string
}

export type ClipboardTogglePinMessage = {
  type: "clipboard/toggle-pin"
  payload: { id: string }
}

export type ClipboardTogglePinResponse =
  | { success: true; item?: ClipboardItem }
  | { success: false; error: string }

export type ClipboardDeleteMessage = {
  type: "clipboard/delete"
  payload: { id: string }
}

export type ClipboardDeleteResponse =
  | { success: true }
  | { success: false; error: string }

export type ClipboardClearMessage = {
  type: "clipboard/clear"
}

export type ClipboardClearResponse =
  | { success: true }
  | { success: false; error: string }

export type ClipboardImportMessage = {
  type: "clipboard/import"
  payload: ParsedImportFile
}

export type ClipboardImportResponse =
  | { success: true; summary: ImportSummary }
  | { success: false; error: string }

export type ClipboardUpdateSettingsMessage = {
  type: "clipboard/update-settings"
  payload: Partial<ClipstashSettings>
}

export type ClipboardUpdateSettingsResponse =
  | { success: true; settings: ClipstashSettings; prunedCount: number }
  | { success: false; error: string }

export type ClipboardChangedMessage = {
  type: "clipboard/changed"
}

export type ClipboardRequestMessage =
  | ClipboardCaptureMessage
  | ClipboardTogglePinMessage
  | ClipboardDeleteMessage
  | ClipboardClearMessage
  | ClipboardImportMessage
  | ClipboardUpdateSettingsMessage

export type ClipboardResponseMessage =
  | ClipboardCaptureResponse
  | ClipboardTogglePinResponse
  | ClipboardDeleteResponse
  | ClipboardClearResponse
  | ClipboardImportResponse
  | ClipboardUpdateSettingsResponse

const REQUEST_TYPES = new Set<ClipboardRequestMessage["type"]>([
  "clipboard/capture",
  "clipboard/toggle-pin",
  "clipboard/delete",
  "clipboard/clear",
  "clipboard/import",
  "clipboard/update-settings"
])

export function isClipboardRequestMessage(
  value: unknown
): value is ClipboardRequestMessage {
  if (typeof value !== "object" || value === null) {
    return false
  }

  const record = value as Record<string, unknown>
  return (
    typeof record.type === "string" &&
    REQUEST_TYPES.has(record.type as ClipboardRequestMessage["type"])
  )
}
