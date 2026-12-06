/** Max number of unpinned (recent) items kept. Pinned items never count and are never trimmed. */
export const MAX_HISTORY_ITEMS = 100
/** Largest text snippet (characters) that will be captured or imported. Longer text is skipped, not truncated. */
export const MAX_ITEM_CONTENT_CHARS = 100000
/** Source URLs longer than this are truncated. */
export const MAX_SOURCE_URL_CHARS = 2048
/** Largest import file accepted (bytes). */
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024
/** Most items accepted from a single import file. */
export const MAX_IMPORT_ITEMS = 5000

export const MIN_HISTORY_ITEMS_LIMIT = 10
export const MAX_HISTORY_ITEMS_LIMIT = 500
export const DEFAULT_HISTORY_ITEMS_LIMIT = MAX_HISTORY_ITEMS
export const MAX_EXCLUDED_SITES = 200
