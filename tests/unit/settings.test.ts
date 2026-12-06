import { describe, expect, it } from "vitest"

import { MAX_EXCLUDED_SITES } from "../../src/shared/limits"
import {
  DEFAULT_SETTINGS,
  parseExcludedSitesInput,
  sanitizeExcludedSites,
  sanitizeSettings,
  validateHistoryLimit
} from "../../src/shared/settings"

describe("settings validation and sanitization", () => {
  it("clamps and rounds history limits within bounds", () => {
    expect(validateHistoryLimit(1)).toBe(10)
    expect(validateHistoryLimit(9999)).toBe(500)
    expect(validateHistoryLimit(Number.NaN)).toBe(100)
    expect(validateHistoryLimit("50")).toBe(100)
    expect(validateHistoryLimit(42.6)).toBe(43)
  })

  it("normalizes, deduplicates, and caps excluded sites", () => {
    expect(
      sanitizeExcludedSites([
        "*.BANK.com",
        "https://bank.com/a",
        "*.bank.com",
        "bad pattern"
      ])
    ).toEqual(["*.bank.com", "bank.com"])

    const overLimit = Array.from(
      { length: MAX_EXCLUDED_SITES + 20 },
      (_, idx) => `site-${idx}.example.com`
    )
    expect(sanitizeExcludedSites(overLimit)).toHaveLength(MAX_EXCLUDED_SITES)
  })

  it("sanitizes corrupted or partial settings objects safely", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings([])).toEqual(DEFAULT_SETTINGS)

    const sanitized = sanitizeSettings({
      historyLimit: 5,
      excludedSites: ["1password.com", "invalid *"],
      paused: "yes",
      dontStoreSourceUrls: true,
      hasSeenOnboarding: "nope"
    })

    expect(sanitized).toEqual({
      historyLimit: 10,
      excludedSites: ["1password.com"],
      paused: false,
      dontStoreSourceUrls: true,
      hasSeenOnboarding: false
    })
  })

  it("parses multiline/comma-separated exclusions into valid and invalid lists", () => {
    const parsed = parseExcludedSitesInput(
      "*.bank.com\nhttps://1password.com/app, *.BANK.com\nbad host\n"
    )
    expect(parsed.valid).toEqual(["*.bank.com", "1password.com"])
    expect(parsed.invalid).toEqual(["bad host"])
  })
})
