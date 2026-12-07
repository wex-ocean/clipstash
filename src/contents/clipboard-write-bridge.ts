import type { PlasmoCSConfig } from "plasmo"

import { CLIPSTASH_WRITE_TEXT_EVENT } from "../shared/clipboard-events"
import { installWriteTextHook } from "../shared/install-write-text-hook"
import { MAX_ITEM_CONTENT_CHARS } from "../shared/limits"

export const config: PlasmoCSConfig = {
  matches: ["http://*/*", "https://*/*"],
  all_frames: false,
  run_at: "document_start",
  world: "MAIN"
}

installWriteTextHook(CLIPSTASH_WRITE_TEXT_EVENT, MAX_ITEM_CONTENT_CHARS)
