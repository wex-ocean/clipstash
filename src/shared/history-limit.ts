import type { ClipboardItem } from "../types/clipboard"
import { MAX_HISTORY_ITEMS } from "./limits"

/** Ids of unpinned items outside the `limit` most recent unpinned items. Pinned items are never selected. */
export function selectOverflowIds(
  items: readonly ClipboardItem[],
  limit: number = MAX_HISTORY_ITEMS
): string[] {
  const safeLimit = Math.max(0, Math.floor(limit))
  return items
    .filter((item) => !item.pinned)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(safeLimit)
    .map((item) => item.id)
}
