import { create } from "zustand"

import { listClipboardItems } from "../db/clipboard-repository"
import type {
  ImportSummary,
  ParsedImportFile
} from "../services/clipboard-export-import"
import type {
  ClipboardClearResponse,
  ClipboardDeleteResponse,
  ClipboardImportResponse,
  ClipboardRequestMessage,
  ClipboardTogglePinResponse
} from "../shared/clipboard-messages"
import type { ClipboardItem } from "../types/clipboard"

function sendClipboardMessage<
  TResponse extends { success: boolean; error?: string }
>(
  message: ClipboardRequestMessage
): Promise<Extract<TResponse, { success: true }>> {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (response: TResponse | undefined) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
          return
        }
        if (!response) {
          reject(new Error("No response from background service worker"))
          return
        }
        if (response.success === false) {
          reject(new Error(response.error || "Clipboard operation failed"))
          return
        }
        resolve(response as Extract<TResponse, { success: true }>)
      })
    } catch (error) {
      reject(
        error instanceof Error ? error : new Error("Failed to send message")
      )
    }
  })
}

export interface ClipboardStoreState {
  items: ClipboardItem[]
  isLoaded: boolean
  setItems: (items: ClipboardItem[]) => void
  loadClipboardItems: () => Promise<ClipboardItem[]>
  deleteClipboardItem: (id: string) => Promise<void>
  toggleClipboardItemPin: (id: string) => Promise<ClipboardItem | undefined>
  clearClipboardItems: () => Promise<void>
  importClipboardItems: (data: ParsedImportFile) => Promise<ImportSummary>
}

export const useClipboardStore = create<ClipboardStoreState>((set, get) => ({
  items: [],
  isLoaded: false,

  setItems: (items) => set({ items, isLoaded: true }),

  loadClipboardItems: async () => {
    const items = await listClipboardItems()
    set({ items, isLoaded: true })
    return items
  },

  deleteClipboardItem: async (id) => {
    await sendClipboardMessage<ClipboardDeleteResponse>({
      type: "clipboard/delete",
      payload: { id }
    })
    await get().loadClipboardItems()
  },

  toggleClipboardItemPin: async (id) => {
    const response = await sendClipboardMessage<ClipboardTogglePinResponse>({
      type: "clipboard/toggle-pin",
      payload: { id }
    })
    await get().loadClipboardItems()
    return response.item
  },

  clearClipboardItems: async () => {
    await sendClipboardMessage<ClipboardClearResponse>({
      type: "clipboard/clear"
    })
    await get().loadClipboardItems()
  },

  importClipboardItems: async (data) => {
    const response = await sendClipboardMessage<ClipboardImportResponse>({
      type: "clipboard/import",
      payload: data
    })
    await get().loadClipboardItems()
    return response.summary
  }
}))
