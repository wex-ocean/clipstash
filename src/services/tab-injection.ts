import { CLIPSTASH_WRITE_TEXT_EVENT } from "../shared/clipboard-events"
import { installWriteTextHook } from "../shared/install-write-text-hook"
import { MAX_ITEM_CONTENT_CHARS } from "../shared/limits"

export function isInjectableUrl(url?: string): boolean {
  if (!url) {
    return false
  }

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false
  }

  if (parsed.hostname === "chromewebstore.google.com") {
    return false
  }

  if (
    parsed.hostname === "chrome.google.com" &&
    parsed.pathname.startsWith("/webstore")
  ) {
    return false
  }

  return true
}

export async function injectIntoOpenTabs(): Promise<void> {
  if (!chrome.scripting || !chrome.tabs) {
    return
  }

  const manifest = chrome.runtime.getManifest()
  const isolatedFiles = (manifest.content_scripts ?? [])
    .filter(
      (script) =>
        (script as { world?: string }).world !== "MAIN"
    )
    .flatMap((script) => script.js ?? [])

  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] })
  const eligibleTabs = tabs.filter(
    (tab): tab is chrome.tabs.Tab & { id: number } =>
      typeof tab.id === "number" && !tab.discarded && isInjectableUrl(tab.url)
  )

  await Promise.allSettled(
    eligibleTabs.map(async (tab) => {
      if (isolatedFiles.length > 0) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: isolatedFiles,
            world: "ISOLATED"
          })
        } catch {
          // Ignore per-tab errors (closed tabs, restricted pages, PDF viewer).
        }
      }

      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: installWriteTextHook,
          args: [CLIPSTASH_WRITE_TEXT_EVENT, MAX_ITEM_CONTENT_CHARS],
          world: "MAIN"
        })
      } catch {
        // Ignore per-tab errors (closed tabs, restricted pages, PDF viewer).
      }
    })
  )
}
