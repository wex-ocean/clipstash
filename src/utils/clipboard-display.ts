import type { ClipboardItem } from "../types/clipboard"

export interface ClipboardGroup {
  id: "pinned" | "today" | "yesterday" | "earlier"
  label: string
  items: ClipboardItem[]
}

export function formatRelativeTime(
  timestamp: number,
  now: number = Date.now()
): string {
  const diffMs = Math.max(0, now - timestamp)
  const seconds = Math.floor(diffMs / 1000)

  if (seconds < 45) {
    return "just now"
  }

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) {
    return `${minutes}m ago`
  }

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours}h ago`
  }

  const days = Math.floor(hours / 24)
  if (days < 7) {
    return `${days}d ago`
  }

  const date = new Date(timestamp)
  const nowYear = new Date(now).getFullYear()
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== nowYear ? { year: "numeric" } : {})
  })
}

export function formatFullTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString()
}

export function extractSourceDomain(source?: string): string | null {
  if (!source) {
    return null
  }

  try {
    const parsed = new URL(source)
    const host = parsed.hostname.replace(/^www\./i, "")
    return host || null
  } catch {
    return null
  }
}

const CODE_HINT_REGEX =
  /(?:^\s{2,}\S|\b(?:function|const|let|var|import|export|return|async|await|class|interface|type)\b|=>|===|!==|\b(?:git|npm|pnpm|npx|yarn|curl|docker|kubectl|python|node)\s|<\/[a-z][\w-]*>|\(\s*\)\s*\{|::|\bhttps?:\/\/\S+)/m

export function isCodeLikeText(text: string): boolean {
  if (!text) {
    return false
  }
  return CODE_HINT_REGEX.test(text)
}

export function isExpandableText(text: string): boolean {
  if (!text) {
    return false
  }
  return text.split(/\r?\n/).length > 2 || text.length > 120
}

export function groupClipboardItems(
  items: readonly ClipboardItem[],
  now: number = Date.now()
): ClipboardGroup[] {
  const nowDate = new Date(now)
  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime()
  const startOfYesterday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate() - 1
  ).getTime()

  const pinned: ClipboardItem[] = []
  const today: ClipboardItem[] = []
  const yesterday: ClipboardItem[] = []
  const earlier: ClipboardItem[] = []

  const sorted = items.slice().sort((a, b) => b.createdAt - a.createdAt)

  for (const item of sorted) {
    if (item.pinned) {
      pinned.push(item)
    } else if (item.createdAt >= startOfToday) {
      today.push(item)
    } else if (item.createdAt >= startOfYesterday) {
      yesterday.push(item)
    } else {
      earlier.push(item)
    }
  }

  const groups: ClipboardGroup[] = []
  if (pinned.length > 0) {
    groups.push({ id: "pinned", label: "Pinned", items: pinned })
  }
  if (today.length > 0) {
    groups.push({ id: "today", label: "Today", items: today })
  }
  if (yesterday.length > 0) {
    groups.push({ id: "yesterday", label: "Yesterday", items: yesterday })
  }
  if (earlier.length > 0) {
    groups.push({ id: "earlier", label: "Earlier", items: earlier })
  }

  return groups
}
