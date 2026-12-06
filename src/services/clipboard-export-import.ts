import { normalizeSource, validateTextContent } from "../shared/clipboard-validation"
import { MAX_IMPORT_FILE_BYTES, MAX_IMPORT_ITEMS } from "../shared/limits"
import type { ClipboardItem, ClipboardTextItem } from "../types/clipboard"

/** Version of the export file schema — bump on breaking changes. */
export const EXPORT_FORMAT_VERSION = 1

export interface ClipstashExportData {
  version: number
  exportedAt: string
  itemCount: number
  items: ClipboardItem[]
}

export interface ParsedImportFile {
  version: number
  items: unknown[]
}

export interface PreparedImport {
  toInsert: ClipboardTextItem[]
  duplicates: number
  invalid: number
}

export interface ImportSummary {
  imported: number
  duplicates: number
  invalid: number
  trimmed: number
  evictedExisting: number
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export function buildExportPayload(items: ClipboardItem[]): ClipstashExportData {
  return {
    version: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    itemCount: items.length,
    items
  }
}

export function downloadExportFile(data: ClipstashExportData): void {
  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: "application/json" })
  const url = URL.createObjectURL(blob)

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 19)

  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `clipstash-export-${timestamp}.json`
  document.body.appendChild(anchor)
  anchor.click()

  // Clean up
  window.setTimeout(() => {
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)
  }, 100)
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

function maxFileSizeMb(): number {
  return Math.round(MAX_IMPORT_FILE_BYTES / 1048576)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function assertImportFileSize(size: number): void {
  if (size > MAX_IMPORT_FILE_BYTES) {
    throw new Error(`File is too large (max ${maxFileSizeMb()} MB)`)
  }
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error("Failed to read file"))
    reader.readAsText(file)
  })
}

export function parseExportFile(jsonString: string): ParsedImportFile {
  if (jsonString.length > MAX_IMPORT_FILE_BYTES) {
    throw new Error(`File is too large (max ${maxFileSizeMb()} MB)`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonString)
  } catch {
    throw new Error("File is not valid JSON")
  }

  if (!isPlainObject(parsed)) {
    throw new Error("Invalid file: root value is not an object")
  }

  if (
    typeof parsed.version !== "number" ||
    !Number.isInteger(parsed.version) ||
    parsed.version < 1
  ) {
    throw new Error("Invalid file: missing or unsupported version")
  }

  if (parsed.version > EXPORT_FORMAT_VERSION) {
    throw new Error("This file was exported by a newer version of Clipstash")
  }

  if (!Array.isArray(parsed.items)) {
    throw new Error("Invalid file: items field is not an array")
  }

  if (parsed.items.length > MAX_IMPORT_ITEMS) {
    throw new Error(`Invalid file: too many items (max ${MAX_IMPORT_ITEMS})`)
  }

  return {
    version: parsed.version,
    items: parsed.items
  }
}

export function sanitizeImportedItem(raw: unknown): ClipboardTextItem | null {
  if (!isPlainObject(raw)) {
    return null
  }

  if (typeof raw.id !== "string" || raw.id.length < 1 || raw.id.length > 128) {
    return null
  }

  if (raw.type !== "text") {
    return null
  }

  const contentCheck = validateTextContent(raw.content)
  if (contentCheck.ok === false) {
    return null
  }

  if (
    typeof raw.createdAt !== "number" ||
    !Number.isFinite(raw.createdAt) ||
    raw.createdAt <= 0
  ) {
    return null
  }

  const now = Date.now()
  const createdAt = Math.min(raw.createdAt, now)
  const updatedAt =
    typeof raw.updatedAt === "number" &&
    Number.isFinite(raw.updatedAt) &&
    raw.updatedAt > 0
      ? Math.min(raw.updatedAt, now)
      : createdAt

  const sanitized: ClipboardTextItem = {
    id: raw.id,
    type: "text",
    content: contentCheck.value,
    createdAt,
    updatedAt,
    pinned: raw.pinned === true
  }

  const source = normalizeSource(raw.source)
  if (source !== undefined) {
    sanitized.source = source
  }

  if (Array.isArray(raw.tags)) {
    const tags = raw.tags
      .filter(
        (tag): tag is string =>
          typeof tag === "string" && tag.length >= 1 && tag.length <= 64
      )
      .slice(0, 20)

    if (tags.length > 0) {
      sanitized.tags = tags
    }
  }

  return sanitized
}

export function prepareImport(
  data: ParsedImportFile,
  existingItems: readonly ClipboardItem[]
): PreparedImport {
  const seenIds = new Set(existingItems.map((item) => item.id))
  const seenContent = new Set(
    existingItems
      .filter((item): item is ClipboardTextItem => item.type === "text")
      .map((item) => item.content)
  )

  const toInsert: ClipboardTextItem[] = []
  let duplicates = 0
  let invalid = 0

  for (const raw of data.items) {
    const item = sanitizeImportedItem(raw)
    if (!item) {
      invalid++
      continue
    }

    if (seenIds.has(item.id) || seenContent.has(item.content)) {
      duplicates++
      continue
    }

    seenIds.add(item.id)
    seenContent.add(item.content)
    toInsert.push(item)
  }

  return { toInsert, duplicates, invalid }
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`
}

export function formatImportSummary(summary: ImportSummary): string {
  if (summary.imported === 0 && summary.trimmed === 0) {
    if (summary.duplicates > 0 && summary.invalid === 0) {
      return "All items already exist"
    }
    if (summary.duplicates === 0) {
      return "No valid items found"
    }
  }

  const parts: string[] = [`Imported ${plural(summary.imported, "item")}`]

  if (summary.duplicates > 0) {
    parts.push(`${plural(summary.duplicates, "duplicate")} skipped`)
  }
  if (summary.invalid > 0) {
    parts.push(`${summary.invalid} invalid skipped`)
  }
  if (summary.trimmed > 0) {
    parts.push(`${summary.trimmed} too old to keep`)
  }
  if (summary.evictedExisting > 0) {
    parts.push(
      `${plural(summary.evictedExisting, "older item")} removed to stay within the history limit`
    )
  }

  return parts.join(", ")
}
