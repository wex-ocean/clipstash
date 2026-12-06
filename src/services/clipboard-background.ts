import { openDatabase } from "../db/clipstash-db"
import { validateCapturePayload } from "../shared/clipboard-validation"
import type {
  ClipboardCaptureMessage,
  ClipboardCaptureResponse
} from "../shared/clipboard-messages"
import { useClipboardStore } from "../store/clipboard-store"

export async function initializeClipboardBackground() {
  await openDatabase()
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
    const { item, duplicate } = await useClipboardStore
      .getState()
      .captureTextItem(validated.value)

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
