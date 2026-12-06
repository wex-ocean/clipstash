import { generateClipboardItemId } from "../models/clipboard-item"
import {
  prepareImport,
  type ImportSummary,
  type ParsedImportFile
} from "../services/clipboard-export-import"
import { MAX_HISTORY_ITEMS } from "../shared/limits"
import type { ClipboardItem, ClipboardTextItem } from "../types/clipboard"
import { db } from "./clipstash-db"
import { enforceHistoryLimit } from "./enforce-history-limit"

export interface CaptureTextInput {
  content: string
  source?: string
}

export interface CaptureTextResult {
  item: ClipboardTextItem
  duplicate: boolean
}

export async function listClipboardItems(): Promise<ClipboardItem[]> {
  return db.clipboardItems.orderBy("createdAt").reverse().toArray()
}

export async function pruneClipboardHistoryOnInit(
  historyLimit: number = MAX_HISTORY_ITEMS
): Promise<string[]> {
  return enforceHistoryLimit(historyLimit)
}

export async function applyHistoryLimit(
  historyLimit: number
): Promise<string[]> {
  let removedIds: string[] = []
  await db.transaction("rw", db.clipboardItems, async () => {
    removedIds = await enforceHistoryLimit(historyLimit)
  })
  return removedIds
}

export async function captureClipboardText(
  { content, source }: CaptureTextInput,
  historyLimit: number = MAX_HISTORY_ITEMS,
  stripSource: boolean = false
): Promise<CaptureTextResult> {
  let result: CaptureTextResult | undefined

  await db.transaction("rw", db.clipboardItems, async () => {
    const now = Date.now()
    const existing = (await db.clipboardItems
      .filter((item) => item.type === "text" && item.content === content)
      .first()) as ClipboardTextItem | undefined

    if (existing) {
      // Re-copied text moves back to the top.
      const bumped: ClipboardTextItem = {
        ...existing,
        createdAt: now,
        updatedAt: now,
        source: stripSource ? undefined : source ?? existing.source
      }
      await db.clipboardItems.put(bumped)
      result = { item: bumped, duplicate: true }
    } else {
      const created: ClipboardTextItem = {
        id: generateClipboardItemId(),
        type: "text",
        content,
        source: stripSource ? undefined : source,
        pinned: false,
        createdAt: now,
        updatedAt: now
      }
      await db.clipboardItems.add(created)
      result = { item: created, duplicate: false }
    }

    await enforceHistoryLimit(historyLimit)
  })

  if (!result) {
    throw new Error("Failed to capture clipboard text")
  }

  return result
}

export async function toggleClipboardItemPin(
  id: string,
  historyLimit: number = MAX_HISTORY_ITEMS
): Promise<ClipboardItem | undefined> {
  let updated: ClipboardItem | undefined

  await db.transaction("rw", db.clipboardItems, async () => {
    const existing = await db.clipboardItems.get(id)
    if (!existing) {
      return
    }

    const nextItem: ClipboardItem = {
      ...existing,
      pinned: !existing.pinned,
      updatedAt: Date.now()
    }

    await db.clipboardItems.put(nextItem)

    if (!nextItem.pinned) {
      await enforceHistoryLimit(historyLimit)
    }

    updated = nextItem
  })

  return updated
}

export async function deleteClipboardItemRecord(id: string): Promise<void> {
  await db.clipboardItems.delete(id)
}

export async function clearClipboardItemRecords(): Promise<void> {
  await db.clipboardItems.clear()
}

export async function importClipboardItemRecords(
  data: ParsedImportFile,
  historyLimit: number = MAX_HISTORY_ITEMS
): Promise<ImportSummary> {
  let toInsert: ClipboardTextItem[] = []
  let duplicates = 0
  let invalid = 0
  let removedIds: string[] = []

  await db.transaction("rw", db.clipboardItems, async () => {
    const existing = await db.clipboardItems.toArray()
    const prepared = prepareImport(data, existing)
    toInsert = prepared.toInsert
    duplicates = prepared.duplicates
    invalid = prepared.invalid

    if (toInsert.length > 0) {
      await db.clipboardItems.bulkAdd(toInsert)
    }

    removedIds = await enforceHistoryLimit(historyLimit)
  })

  const insertedIds = new Set(toInsert.map((item) => item.id))
  const trimmed = removedIds.filter((id) => insertedIds.has(id)).length

  return {
    imported: toInsert.length - trimmed,
    duplicates,
    invalid,
    trimmed,
    evictedExisting: removedIds.length - trimmed
  }
}
