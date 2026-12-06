import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  applyHistoryLimit,
  captureClipboardText,
  clearClipboardItemRecords,
  deleteClipboardItemRecord,
  importClipboardItemRecords,
  listClipboardItems,
  toggleClipboardItemPin
} from "../../src/db/clipboard-repository"
import { db } from "../../src/db/clipstash-db"
import { selectOverflowIds } from "../../src/shared/history-limit"
import type { ClipboardTextItem } from "../../src/types/clipboard"

function makeTextItem(
  id: string,
  content: string,
  createdAt: number,
  pinned: boolean = false
): ClipboardTextItem {
  return {
    id,
    type: "text",
    content,
    createdAt,
    updatedAt: createdAt,
    pinned
  }
}

describe("clipboard-repository & history-limit", () => {
  beforeEach(async () => {
    await db.open()
    await db.clipboardItems.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("captures text verbatim without trimming indentation or trailing newlines", async () => {
    const code = "  def hello():\n    return 'world'\n"
    const res = await captureClipboardText({
      content: code,
      source: "https://example.com/snippet"
    })

    expect(res.duplicate).toBe(false)
    expect(res.item.content).toBe(code)
    expect(res.item.source).toBe("https://example.com/snippet")
    expect(res.item.pinned).toBe(false)

    const items = await listClipboardItems()
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: res.item.id,
      content: code,
      source: "https://example.com/snippet"
    })
  })

  it("moves re-copied text back to the top and preserves id", async () => {
    let now = 1000
    vi.spyOn(Date, "now").mockImplementation(() => now)
    const first = await captureClipboardText({
      content: "alpha",
      source: "https://one.example"
    })

    now = 2000
    const second = await captureClipboardText({
      content: "beta",
      source: "https://two.example"
    })

    now = 3000
    const recopied = await captureClipboardText({
      content: "alpha",
      source: "https://three.example"
    })

    expect(recopied.duplicate).toBe(true)
    expect(recopied.item.id).toBe(first.item.id)
    expect(recopied.item.createdAt).toBe(3000)
    expect(recopied.item.source).toBe("https://three.example")

    const items = await listClipboardItems()
    expect(items.map((i) => i.id)).toEqual([first.item.id, second.item.id])
  })

  it("strips source URLs on new and re-copied items when stripSource is true", async () => {
    let now = 1000
    vi.spyOn(Date, "now").mockImplementation(() => now)
    const created = await captureClipboardText(
      { content: "secret-snippet", source: "https://private.example" },
      100,
      false
    )
    expect(created.item.source).toBe("https://private.example")

    now = 2000
    const recopied = await captureClipboardText(
      { content: "secret-snippet", source: "https://other.example" },
      100,
      true
    )
    expect(recopied.item.source).toBeUndefined()

    const fresh = await captureClipboardText(
      { content: "fresh-snippet", source: "https://other.example" },
      100,
      true
    )
    expect(fresh.item.source).toBeUndefined()
  })

  it("selectOverflowIds never selects pinned items", () => {
    const items: ClipboardTextItem[] = []
    for (let i = 0; i < 3; i++) {
      items.push(makeTextItem(`pin-${i}`, `pinned ${i}`, 100 + i, true))
    }
    for (let i = 0; i < 105; i++) {
      items.push(makeTextItem(`u-${i}`, `unpinned ${i}`, 1000 + i, false))
    }

    const overflow = selectOverflowIds(items, 100)
    expect(overflow.sort()).toEqual(["u-0", "u-1", "u-2", "u-3", "u-4"])
    expect(overflow.some((id) => id.startsWith("pin-"))).toBe(false)

    const manyPinned: ClipboardTextItem[] = []
    for (let i = 0; i < 150; i++) {
      manyPinned.push(makeTextItem(`p-${i}`, `p ${i}`, 100 + i, true))
    }
    for (let i = 0; i < 10; i++) {
      manyPinned.push(makeTextItem(`r-${i}`, `r ${i}`, 1000 + i, false))
    }
    expect(selectOverflowIds(manyPinned, 100)).toEqual([])
  })

  it("protects pinned items while pruning unpinned items on capture and dynamic limit changes", async () => {
    const seed: ClipboardTextItem[] = []
    for (let i = 0; i < 4; i++) {
      seed.push(makeTextItem(`pin-${i}`, `pin-${i}`, 10 + i, true))
    }
    for (let i = 0; i < 30; i++) {
      seed.push(makeTextItem(`rec-${i}`, `rec-${i}`, 1000 + i, false))
    }
    await db.clipboardItems.bulkAdd(seed)

    const removed = await applyHistoryLimit(15)
    expect(removed).toHaveLength(15)
    expect(removed.every((id) => id.startsWith("rec-"))).toBe(true)

    const remaining = await listClipboardItems()
    expect(remaining).toHaveLength(19)
    expect(remaining.filter((i) => i.pinned)).toHaveLength(4)
    expect(remaining.filter((i) => !i.pinned)).toHaveLength(15)

    // Capturing one more with limit 15 keeps 15 unpinned + 4 pinned
    await captureClipboardText({ content: "newest" }, 15)
    const afterCapture = await listClipboardItems()
    expect(afterCapture).toHaveLength(19)
    expect(afterCapture.filter((i) => i.pinned)).toHaveLength(4)
  })

  it("toggles pin state and enforces limit upon unpinning", async () => {
    const seed: ClipboardTextItem[] = [
      makeTextItem("old-pinned", "old pinned", 10, true)
    ]
    for (let i = 0; i < 10; i++) {
      seed.push(makeTextItem(`u-${i}`, `u-${i}`, 1000 + i, false))
    }
    await db.clipboardItems.bulkAdd(seed)

    expect(await toggleClipboardItemPin("missing-id", 10)).toBeUndefined()

    const unpinned = await toggleClipboardItemPin("old-pinned", 10)
    expect(unpinned?.pinned).toBe(false)

    const afterUnpin = await listClipboardItems()
    expect(afterUnpin).toHaveLength(10)
    expect(afterUnpin.some((i) => i.id === "old-pinned")).toBe(false)
  })

  it("deletes single items and clears all items", async () => {
    const first = await captureClipboardText({ content: "one" })
    await captureClipboardText({ content: "two" })

    await deleteClipboardItemRecord(first.item.id)
    let items = await listClipboardItems()
    expect(items).toHaveLength(1)
    expect(items[0]?.id).not.toBe(first.item.id)

    await clearClipboardItemRecords()
    items = await listClipboardItems()
    expect(items).toHaveLength(0)
  })

  it("imports items with accurate counts and respects pinned items", async () => {
    await db.clipboardItems.bulkAdd([
      makeTextItem("pin-keep", "pinned content", 10, true),
      makeTextItem("dup-id", "existing one", 2000, false),
      makeTextItem("old-existing", "old existing", 500, false)
    ])

    const summary = await importClipboardItemRecords(
      {
        version: 1,
        items: [
          {
            id: "dup-id",
            type: "text",
            content: "different",
            createdAt: 3000
          },
          {
            id: "dup-content",
            type: "text",
            content: "existing one",
            createdAt: 3001
          },
          { id: "new-1", type: "text", content: "fresh 1", createdAt: 3002 },
          { id: "new-2", type: "text", content: "fresh 2", createdAt: 3003 },
          { id: "too-old", type: "text", content: "too old", createdAt: 100 },
          { id: "bad", type: "text", content: "   ", createdAt: 3005 }
        ]
      },
      3
    )

    // Unpinned pool: existing dup-id (2000), old-existing (500), new-1 (3002), new-2 (3003), too-old (100)
    // Limit 3 keeps new-2 (3003), new-1 (3002), dup-id (2000) -> evicts old-existing (500) and too-old (100)
    expect(summary).toEqual({
      imported: 2,
      duplicates: 2,
      invalid: 1,
      trimmed: 1,
      evictedExisting: 1
    })

    const finalItems = await listClipboardItems()
    expect(finalItems.some((i) => i.id === "pin-keep")).toBe(true)
    expect(finalItems).toHaveLength(4)
  })
})
