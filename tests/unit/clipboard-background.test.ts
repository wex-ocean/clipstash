import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { listClipboardItems } from "../../src/db/clipboard-repository"
import { db } from "../../src/db/clipstash-db"
import {
  handleClipboardMessage,
  togglePauseFromCommand
} from "../../src/services/clipboard-background"
import {
  installMockChrome,
  uninstallMockChrome,
  type MockChromeHandle
} from "./helpers/mock-chrome"

describe("clipboard-background message handler", () => {
  let chromeHandle: MockChromeHandle

  beforeEach(async () => {
    await db.open()
    await db.clipboardItems.clear()
    chromeHandle = installMockChrome()
  })

  afterEach(() => {
    uninstallMockChrome()
  })

  it("rejects capture when paused without writing to DB", async () => {
    chromeHandle.reset({ paused: true })

    const res = await handleClipboardMessage(
      {
        type: "clipboard/capture",
        payload: { content: "should not save", source: "https://example.com" }
      },
      "https://example.com"
    )

    expect(res).toEqual({
      success: false,
      duplicate: false,
      error: "Capture is paused"
    })
    expect(await listClipboardItems()).toHaveLength(0)
  })

  it("rejects capture when senderUrl or payload source matches excludedSites", async () => {
    chromeHandle.reset({ excludedSites: ["*.bank.com"] })

    // Spoofed safe payload.source must still be blocked by trusted senderUrl
    const res = await handleClipboardMessage(
      {
        type: "clipboard/capture",
        payload: { content: "account balance", source: "https://safe.example" }
      },
      "https://app.bank.com/transfer"
    )

    expect(res).toEqual({
      success: false,
      duplicate: false,
      error: "Site is excluded"
    })
    expect(await listClipboardItems()).toHaveLength(0)
  })

  it("strips source URLs when dontStoreSourceUrls is enabled", async () => {
    chromeHandle.reset({ dontStoreSourceUrls: true })

    const res = await handleClipboardMessage(
      {
        type: "clipboard/capture",
        payload: {
          content: "copied text",
          source: "https://example.com/secret"
        }
      },
      "https://example.com/secret"
    )

    expect(res.success).toBe(true)
    const items = await listClipboardItems()
    expect(items).toHaveLength(1)
    expect(items[0]?.source).toBeUndefined()
  })

  it("broadcasts clipboard/changed after capturing and routes pin/delete/clear/import", async () => {
    const cap = await handleClipboardMessage({
      type: "clipboard/capture",
      payload: { content: "item-one", source: "https://example.com" }
    })
    expect(cap.success).toBe(true)
    expect(chromeHandle.sentMessages).toContainEqual({
      type: "clipboard/changed"
    })

    const items = await listClipboardItems()
    const id = items[0]!.id

    const pinRes = await handleClipboardMessage({
      type: "clipboard/toggle-pin",
      payload: { id }
    })
    expect(pinRes.success).toBe(true)
    expect((await listClipboardItems())[0]?.pinned).toBe(true)

    const delRes = await handleClipboardMessage({
      type: "clipboard/delete",
      payload: { id }
    })
    expect(delRes).toEqual({ success: true })
    expect(await listClipboardItems()).toHaveLength(0)

    const impRes = await handleClipboardMessage({
      type: "clipboard/import",
      payload: {
        version: 1,
        items: [
          {
            id: "imp-1",
            type: "text",
            content: "imported",
            createdAt: 1700000000000
          }
        ]
      }
    })
    expect(impRes).toEqual({
      success: true,
      summary: {
        imported: 1,
        duplicates: 0,
        invalid: 0,
        trimmed: 0,
        evictedExisting: 0
      }
    })

    const clrRes = await handleClipboardMessage({ type: "clipboard/clear" })
    expect(clrRes).toEqual({ success: true })
    expect(await listClipboardItems()).toHaveLength(0)
  })

  it("prunes oldest unpinned items when lowering historyLimit via update-settings and syncs badge", async () => {
    await db.clipboardItems.bulkAdd([
      {
        id: "pin-1",
        type: "text",
        content: "pinned",
        createdAt: 100,
        updatedAt: 100,
        pinned: true
      },
      ...Array.from({ length: 15 }, (_, idx) => ({
        id: `u-${idx}`,
        type: "text" as const,
        content: `u-${idx}`,
        createdAt: 1000 + idx,
        updatedAt: 1000 + idx,
        pinned: false
      }))
    ])

    const updateRes = await handleClipboardMessage({
      type: "clipboard/update-settings",
      payload: { historyLimit: 10, paused: true }
    })

    expect(updateRes).toEqual({
      success: true,
      settings: {
        historyLimit: 10,
        excludedSites: [],
        paused: true,
        dontStoreSourceUrls: false,
        hasSeenOnboarding: false
      },
      prunedCount: 5
    })
    expect(chromeHandle.badgeState.text).toBe("OFF")

    const remaining = await listClipboardItems()
    expect(remaining).toHaveLength(11)
    expect(remaining.some((item) => item.id === "pin-1")).toBe(true)

    const resumed = await togglePauseFromCommand()
    expect(resumed.paused).toBe(false)
    expect(chromeHandle.badgeState.text).toBe("")
  })
})
