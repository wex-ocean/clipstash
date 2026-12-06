import { MAX_ITEM_CONTENT_CHARS, MAX_SOURCE_URL_CHARS } from "./limits"

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

/** Non-empty (not whitespace-only) string within the size limit. Returned unmodified, never trimmed. */
export function validateTextContent(value: unknown): ValidationResult<string> {
  if (typeof value !== "string") {
    return { ok: false, error: "Content must be a string" }
  }
  if (value.trim().length === 0) {
    return { ok: false, error: "Content is empty" }
  }
  if (value.length > MAX_ITEM_CONTENT_CHARS) {
    return {
      ok: false,
      error: `Content exceeds ${MAX_ITEM_CONTENT_CHARS} characters`
    }
  }
  return { ok: true, value }
}

export function normalizeSource(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.length > MAX_SOURCE_URL_CHARS
    ? trimmed.slice(0, MAX_SOURCE_URL_CHARS)
    : trimmed
}

export function validateCapturePayload(
  payload: unknown
): ValidationResult<{ content: string; source?: string }> {
  if (typeof payload !== "object" || payload === null) {
    return { ok: false, error: "Invalid capture payload" }
  }
  const record = payload as Record<string, unknown>
  const content = validateTextContent(record.content)
  if (content.ok === false) {
    return { ok: false, error: content.error }
  }
  return {
    ok: true,
    value: { content: content.value, source: normalizeSource(record.source) }
  }
}
