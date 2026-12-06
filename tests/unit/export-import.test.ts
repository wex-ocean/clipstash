import { describe, expect, it } from "vitest"

import {
  assertImportFileSize,
  formatImportSummary,
  parseExportFile,
  prepareImport,
  sanitizeImportedItem
} from "../../src/services/clipboard-export-import"
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_ITEM_CONTENT_CHARS
} from "../../src/shared/limits"
import type { ClipboardTextItem } from "../../src/types/clipboard"

describe("clipboard-export-import", () => {
  it("enforces max import file size", () => {
    expect(() => assertImportFileSize(MAX_IMPORT_FILE_BYTES)).not.toThrow()
    expect(() => assertImportFileSize(MAX_IMPORT_FILE_BYTES + 1)).toThrow(
      /File is too large/
    )
  })

  it("rejects malformed, oversized, or unsupported export JSON", () => {
    expect(() => parseExportFile("{not json")).toThrow(/not valid JSON/)
    expect(() => parseExportFile("[]")).toThrow(/not an object/)
    expect(() =>
      parseExportFile(JSON.stringify({ version: 0, items: [] }))
    ).toThrow(/unsupported version/)
    expect(() =>
      parseExportFile(JSON.stringify({ version: 2, items: [] }))
    ).toThrow(/newer version/)
    expect(() =>
      parseExportFile(JSON.stringify({ version: 1, items: {} }))
    ).toThrow(/not an array/)
    expect(() =>
      parseExportFile(
        JSON.stringify({ version: 1, items: new Array(5001).fill({}) })
      )
    ).toThrow(/too many items/)
    expect(() =>
      parseExportFile("x".repeat(MAX_IMPORT_FILE_BYTES + 1))
    ).toThrow(/too large/)

    const valid = parseExportFile(JSON.stringify({ version: 1, items: [] }))
    expect(valid).toEqual({ version: 1, items: [] })
  })

  it("sanitizes imported items, preserves untrimmed text, clamps timestamps, and strips extra fields", () => {
    const code = "  def f():\n    pass\n"
    const ok = sanitizeImportedItem({
      id: "id-1",
      type: "text",
      content: code,
      createdAt: 1700000000000,
      pinned: false
    })
    expect(ok).not.toBeNull()
    expect(ok?.content).toBe(code)

    expect(
      sanitizeImportedItem({
        id: "x",
        type: "text",
        content: "   \n\t ",
        createdAt: 1000
      })
    ).toBeNull()
    expect(
      sanitizeImportedItem({ type: "text", content: "hi", createdAt: 1000 })
    ).toBeNull()
    expect(
      sanitizeImportedItem({
        id: "x",
        type: "image",
        imageDataUrl: "data:image/png;base64,AAA",
        createdAt: 1000
      })
    ).toBeNull()
    expect(
      sanitizeImportedItem({
        id: "x",
        type: "text",
        content: "a".repeat(MAX_ITEM_CONTENT_CHARS + 1),
        createdAt: 1000
      })
    ).toBeNull()
    expect(
      sanitizeImportedItem({ id: "x", type: "text", content: "hi" })
    ).toBeNull()

    const future = Date.now() + 999999999
    const clamped = sanitizeImportedItem({
      id: "x",
      type: "text",
      content: "hi",
      createdAt: future,
      updatedAt: future,
      evil: "<script>",
      pinned: "yes"
    })
    expect(clamped).not.toBeNull()
    expect(clamped!.createdAt).toBeLessThanOrEqual(Date.now())
    expect(clamped!.updatedAt).toBeLessThanOrEqual(Date.now())
    expect("evil" in clamped!).toBe(false)
    expect(clamped!.pinned).toBe(false)
  })

  it("deduplicates against existing items and within the import file", () => {
    const existing: ClipboardTextItem[] = [
      {
        id: "a",
        type: "text",
        content: "x",
        createdAt: 100,
        updatedAt: 100,
        pinned: false
      }
    ]
    const prepared = prepareImport(
      {
        version: 1,
        items: [
          { id: "a", type: "text", content: "different", createdAt: 200 },
          { id: "b", type: "text", content: "x", createdAt: 201 },
          { id: "c", type: "text", content: "y", createdAt: 202 },
          { id: "d", type: "text", content: "y", createdAt: 203 },
          { id: "bad", type: "text", content: "", createdAt: 204 }
        ]
      },
      existing
    )

    expect(prepared.toInsert).toHaveLength(1)
    expect(prepared.toInsert[0]).toMatchObject({ id: "c", content: "y" })
    expect(prepared.duplicates).toBe(3)
    expect(prepared.invalid).toBe(1)
  })

  it("formats human-readable import summaries", () => {
    expect(
      formatImportSummary({
        imported: 0,
        duplicates: 2,
        invalid: 0,
        trimmed: 0,
        evictedExisting: 0
      })
    ).toBe("All items already exist")

    expect(
      formatImportSummary({
        imported: 0,
        duplicates: 0,
        invalid: 3,
        trimmed: 0,
        evictedExisting: 0
      })
    ).toBe("No valid items found")

    expect(
      formatImportSummary({
        imported: 1,
        duplicates: 0,
        invalid: 0,
        trimmed: 0,
        evictedExisting: 0
      })
    ).toBe("Imported 1 item")

    const full = formatImportSummary({
      imported: 5,
      duplicates: 2,
      invalid: 1,
      trimmed: 3,
      evictedExisting: 4
    })
    expect(full).toContain("Imported 5 items")
    expect(full).toContain("2 duplicates skipped")
    expect(full).toContain("1 invalid skipped")
    expect(full).toContain("3 too old to keep")
    expect(full).toContain(
      "4 older items removed to stay within the history limit"
    )
  })
})
