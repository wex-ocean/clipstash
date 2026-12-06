import {
  handleClipboardCapture,
  initializeClipboardBackground
} from "./services/clipboard-background"
import { injectIntoOpenTabs } from "./services/tab-injection"
import type {
  ClipboardCaptureMessage,
  ClipboardCaptureResponse
} from "./shared/clipboard-messages"

initializeClipboardBackground().catch((error) => {
  console.error("Clipstash background init failed", error)
})

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install" || details.reason === "update") {
    injectIntoOpenTabs().catch((error) => {
      console.error("Clipstash tab injection failed", error)
    })
  }
})

chrome.runtime.onMessage.addListener(
  (message: ClipboardCaptureMessage, sender, sendResponse) => {
    if (message?.type !== "clipboard/capture") {
      return false
    }

    handleClipboardCapture(message).then(
      (response: ClipboardCaptureResponse) => {
        sendResponse(response)
      }
    )

    return true
  }
)
