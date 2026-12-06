import {
  DEFAULT_HISTORY_ITEMS_LIMIT,
  MAX_EXCLUDED_SITES,
  MAX_HISTORY_ITEMS_LIMIT,
  MIN_HISTORY_ITEMS_LIMIT
} from "./limits"
import { normalizeSitePattern } from "./site-exclusion"

export const SETTINGS_STORAGE_KEY = "clipstashSettings"

export interface ClipstashSettings {
  historyLimit: number
  excludedSites: string[]
  paused: boolean
  dontStoreSourceUrls: boolean
  hasSeenOnboarding: boolean
}

export const DEFAULT_SETTINGS: ClipstashSettings = {
  historyLimit: DEFAULT_HISTORY_ITEMS_LIMIT,
  excludedSites: [],
  paused: false,
  dontStoreSourceUrls: false,
  hasSeenOnboarding: false
}

export function validateHistoryLimit(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_SETTINGS.historyLimit
  }
  const rounded = Math.round(value)
  if (rounded < MIN_HISTORY_ITEMS_LIMIT) {
    return MIN_HISTORY_ITEMS_LIMIT
  }
  if (rounded > MAX_HISTORY_ITEMS_LIMIT) {
    return MAX_HISTORY_ITEMS_LIMIT
  }
  return rounded
}

export function sanitizeExcludedSites(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  const seen = new Set<string>()
  const result: string[] = []

  for (const entry of value) {
    if (typeof entry !== "string") {
      continue
    }
    const normalized = normalizeSitePattern(entry)
    if (!normalized || seen.has(normalized)) {
      continue
    }
    seen.add(normalized)
    result.push(normalized)
    if (result.length >= MAX_EXCLUDED_SITES) {
      break
    }
  }

  return result
}

export function sanitizeSettings(
  raw: unknown,
  fallback: ClipstashSettings = DEFAULT_SETTINGS
): ClipstashSettings {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {
      ...fallback,
      excludedSites: [...fallback.excludedSites]
    }
  }

  const record = raw as Record<string, unknown>

  return {
    historyLimit:
      "historyLimit" in record
        ? validateHistoryLimit(record.historyLimit)
        : fallback.historyLimit,
    excludedSites:
      "excludedSites" in record
        ? sanitizeExcludedSites(record.excludedSites)
        : [...fallback.excludedSites],
    paused:
      typeof record.paused === "boolean" ? record.paused : fallback.paused,
    dontStoreSourceUrls:
      typeof record.dontStoreSourceUrls === "boolean"
        ? record.dontStoreSourceUrls
        : fallback.dontStoreSourceUrls,
    hasSeenOnboarding:
      typeof record.hasSeenOnboarding === "boolean"
        ? record.hasSeenOnboarding
        : fallback.hasSeenOnboarding
  }
}

export function parseExcludedSitesInput(text: string): {
  valid: string[]
  invalid: string[]
} {
  const tokens = text
    .split(/[\r\n,]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)

  const seenValid = new Set<string>()
  const valid: string[] = []
  const invalid: string[] = []

  for (const token of tokens) {
    const normalized = normalizeSitePattern(token)
    if (!normalized) {
      invalid.push(token)
      continue
    }
    if (!seenValid.has(normalized) && valid.length < MAX_EXCLUDED_SITES) {
      seenValid.add(normalized)
      valid.push(normalized)
    }
  }

  return { valid, invalid }
}
