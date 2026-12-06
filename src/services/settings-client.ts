import type { ClipboardUpdateSettingsResponse } from "../shared/clipboard-messages"
import type { ClipstashSettings } from "../shared/settings"

export function updateSettingsViaBackground(
  partial: Partial<ClipstashSettings>
): Promise<{ settings: ClipstashSettings; prunedCount: number }> {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(
        {
          type: "clipboard/update-settings",
          payload: partial
        },
        (response: ClipboardUpdateSettingsResponse | undefined) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message))
            return
          }
          if (!response) {
            reject(new Error("No response from background service worker"))
            return
          }
          if (response.success === false) {
            reject(new Error(response.error || "Failed to update settings"))
            return
          }
          resolve({
            settings: response.settings,
            prunedCount: response.prunedCount
          })
        }
      )
    } catch (error) {
      reject(
        error instanceof Error ? error : new Error("Failed to send settings")
      )
    }
  })
}
