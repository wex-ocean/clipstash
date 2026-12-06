import { create } from "zustand"
import { db } from "../db/clipstash-db"
import { enforceHistoryLimit } from "../db/enforce-history-limit"
import { generateClipboardItemId } from "../models/clipboard-item"
import {
  prepareImport,
  type ImportSummary,
  type ParsedImportFile
} from "../services/clipboard-export-import"
import type {
  ClipboardItem,
  ClipboardItemUpdate,
  ClipboardTextItem
} from "../types/clipboard"

export interface CaptureTextInput {
  content: string
  source?: string
}

export interface CaptureTextResult {
  item: ClipboardTextItem
  duplicate: boolean
}

export interface ClipboardStoreState {
  items: ClipboardItem[]
  activeItemId: string | null
  isLoaded: boolean
  loadClipboardItems: () => Promise<ClipboardItem[]>
  captureTextItem: (input: CaptureTextInput) => Promise<CaptureTextResult>
  updateClipboardItem: (id: string, changes: ClipboardItemUpdate) => Promise<ClipboardItem | undefined>
  deleteClipboardItem: (id: string) => Promise<void>
  toggleClipboardItemPin: (id: string) => Promise<ClipboardItem | undefined>
  setActiveItem: (id: string | null) => void
  clearClipboardItems: () => Promise<void>
  importClipboardItems: (data: ParsedImportFile) => Promise<ImportSummary>
}

export const useClipboardStore = create<ClipboardStoreState>((set, get) => ({
  items: [],
  activeItemId: null,
  isLoaded: false,

  loadClipboardItems: async () => {
    await enforceHistoryLimit()
    const items = await db.clipboardItems.orderBy("createdAt").reverse().toArray()
    set({ items, isLoaded: true })
    return items
  },

  captureTextItem: async ({ content, source }) => {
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
          source: source ?? existing.source
        }
        await db.clipboardItems.put(bumped)
        result = { item: bumped, duplicate: true }
      } else {
        const created: ClipboardTextItem = {
          id: generateClipboardItemId(),
          type: "text",
          content,
          source,
          pinned: false,
          createdAt: now,
          updatedAt: now
        }
        await db.clipboardItems.add(created)
        result = { item: created, duplicate: false }
      }

      await enforceHistoryLimit()
    })

    await get().loadClipboardItems()
    return result!
  },

  updateClipboardItem: async (id, changes) => {
    const updatedAt = Date.now()
    const changesWithTimestamp: ClipboardItemUpdate = {
      ...changes,
      updatedAt
    }

    await db.clipboardItems.update(id, changesWithTimestamp)

    const nextItem = get().items.map((item) =>
      item.id === id ? { ...item, ...changesWithTimestamp } : item
    )

    set({ items: nextItem })
    return nextItem.find((item) => item.id === id)
  },

  deleteClipboardItem: async (id) => {
    await db.clipboardItems.delete(id)
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
      activeItemId: state.activeItemId === id ? null : state.activeItemId
    }))
  },

  toggleClipboardItemPin: async (id) => {
    const currentItem = get().items.find((item) => item.id === id)
    if (!currentItem) {
      return undefined
    }

    const updatedAt = Date.now()
    const updates: ClipboardItemUpdate = {
      pinned: !currentItem.pinned,
      updatedAt
    }

    await db.clipboardItems.update(id, updates)

    const nextItems = get().items.map((item) =>
      item.id === id ? { ...item, ...updates } : item
    )

    set({ items: nextItems })
    return nextItems.find((item) => item.id === id)
  },

  setActiveItem: (id) => set({ activeItemId: id }),

  clearClipboardItems: async () => {
    await db.clipboardItems.clear()
    set({ items: [], activeItemId: null })
  },

  importClipboardItems: async (data) => {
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

      removedIds = await enforceHistoryLimit()
    })

    const insertedIds = new Set(toInsert.map((item) => item.id))
    const trimmed = removedIds.filter((id) => insertedIds.has(id)).length

    await get().loadClipboardItems()
    return {
      imported: toInsert.length - trimmed,
      duplicates,
      invalid,
      trimmed,
      evictedExisting: removedIds.length - trimmed
    }
  }
}))
