import { describe, expect, it } from "vitest"

import type { ClipboardTextItem } from "../../src/types/clipboard"
import {
  extractSourceDomain,
  formatRelativeTime,
  groupClipboardItems,
  isCodeLikeText,
  isExpandableText
} from "../../src/utils/clipboard-display"

function makeItem(
  id: string,
  createdAt: number,
  pinned: boolean = false
): ClipboardTextItem {
  return {
    id,
    type: "text",
    content: `item-${id}`,
    createdAt,
    updatedAt: createdAt,
    pinned
  }
}

describe("clipboard-display helpers", () => {
  it("formats relative timestamps concisely", () => {
    const now = new Date(2026, 11, 7, 15, 0, 0).getTime()
    expect(formatRelativeTime(now - 10_000, now)).toBe("just now")
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe("5m ago")
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe("3h ago")
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe("2d ago")
    expect(formatRelativeTime(now - 14 * 86_400_000, now)).toMatch(/Nov\s+23/)
  })

  it("extracts domain without www prefix", () => {
    expect(
      extractSourceDomain("https://www.github.com/wex-ocean/clipstash")
    ).toBe("github.com")
    expect(extractSourceDomain("https://docs.google.com/document/d/1")).toBe(
      "docs.google.com"
    )
    expect(extractSourceDomain("not-a-url")).toBeNull()
    expect(extractSourceDomain(undefined)).toBeNull()
  })

  it("detects code-like and expandable text", () => {
    expect(isCodeLikeText("const x = () => 42")).toBe(true)
    expect(isCodeLikeText("  indented line\n  second line")).toBe(true)
    expect(isCodeLikeText("git push origin main")).toBe(true)
    expect(isCodeLikeText("Meeting notes for Tuesday afternoon")).toBe(false)

    expect(isExpandableText("line1\nline2")).toBe(false)
    expect(isExpandableText("line1\nline2\nline3")).toBe(true)
    expect(isExpandableText("a".repeat(121))).toBe(true)
  })

  it("groups items into Pinned, Today, Yesterday, and Earlier", () => {
    const now = new Date(2026, 11, 7, 15, 0, 0).getTime()
    const todayTs = new Date(2026, 11, 7, 9, 30, 0).getTime()
    const yesterdayTs = new Date(2026, 11, 6, 18, 0, 0).getTime()
    const earlierTs = new Date(2026, 11, 1, 12, 0, 0).getTime()

    const groups = groupClipboardItems(
      [
        makeItem("old", earlierTs, false),
        makeItem("pin", earlierTs, true),
        makeItem("yest", yesterdayTs, false),
        makeItem("tod", todayTs, false)
      ],
      now
    )

    expect(groups.map((g) => g.label)).toEqual([
      "Pinned",
      "Today",
      "Yesterday",
      "Earlier"
    ])
    expect(groups[0]?.items.map((i) => i.id)).toEqual(["pin"])
    expect(groups[1]?.items.map((i) => i.id)).toEqual(["tod"])
    expect(groups[2]?.items.map((i) => i.id)).toEqual(["yest"])
    expect(groups[3]?.items.map((i) => i.id)).toEqual(["old"])
  })
})
