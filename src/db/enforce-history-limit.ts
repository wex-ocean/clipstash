import { selectOverflowIds } from "../shared/history-limit"
import { MAX_HISTORY_ITEMS } from "../shared/limits"
import { db } from "./clipstash-db"

/** Deletes unpinned items beyond the limit. Safe inside a Dexie "rw" transaction on clipboardItems. Returns deleted ids. */
export async function enforceHistoryLimit(
  limit: number = MAX_HISTORY_ITEMS
): Promise<string[]> {
  const items = await db.clipboardItems.toArray()
  const overflowIds = selectOverflowIds(items, limit)
  if (overflowIds.length > 0) {
    await db.clipboardItems.bulkDelete(overflowIds)
  }
  return overflowIds
}
