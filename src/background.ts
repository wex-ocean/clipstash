import {
  handleClipboardMessage,
  initializeClipboardBackground,
  openOnboardingIfNeeded,
  togglePauseFromCommand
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

  if (details.reason === "install") {
    openOnboardingIfNeeded().catch((error) => {
      console.error("Clipstash onboarding tab failed", error)
    })
  }
})

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-pause") {
    togglePauseFromCommand().catch((error) => {
      console.error("Clipstash toggle-pause command failed", error)
    })
  }
})

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, sendResponse) => {
    if (!isClipboardRequestMessage(message)) {
      return false
    }

    const senderUrl = sender.tab?.url ?? sender.url
    handleClipboardMessage(message, senderUrl).then((response) => {
      sendResponse(response)
    })

    return true
  }
)
