import {
  handleClipboardMessage,
  initializeClipboardBackground
} from "./services/clipboard-background"
import { injectIntoOpenTabs } from "./services/tab-injection"
import { isClipboardRequestMessage } from "./shared/clipboard-messages"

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
  (message: unknown, _sender, sendResponse) => {
    if (!isClipboardRequestMessage(message)) {
      return false
    }

    handleClipboardMessage(message).then((response) => {
      sendResponse(response)
    })

    return true
  }
)
