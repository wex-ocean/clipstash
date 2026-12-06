export function getDeepActiveElement(
  root: Document | ShadowRoot | undefined = typeof document !== "undefined"
    ? document
    : undefined
): Element | null {
  if (!root) {
    return null
  }

  let active: Element | null = root.activeElement ?? null
  while (active && active.shadowRoot && active.shadowRoot.activeElement) {
    active = active.shadowRoot.activeElement
  }
  return active
}

export function isPasswordField(el: Element | null): boolean {
  if (!el || typeof el.tagName !== "string") {
    return false
  }

  if (el.tagName.toUpperCase() !== "INPUT") {
    return false
  }

  const input = el as HTMLInputElement
  const propType =
    typeof input.type === "string" ? input.type.toLowerCase() : ""
  if (propType === "password") {
    return true
  }

  const attrType = (el.getAttribute?.("type") ?? "").toLowerCase()
  if (attrType === "password") {
    return true
  }

  const autocomplete = (el.getAttribute?.("autocomplete") ?? "").toLowerCase()
  if (
    autocomplete.includes("current-password") ||
    autocomplete.includes("new-password")
  ) {
    return true
  }

  return false
}

export function extractEditableSelection(el: Element | null): string | null {
  if (!el || typeof el.tagName !== "string") {
    return null
  }

  const tag = el.tagName.toUpperCase()
  if (tag !== "TEXTAREA" && tag !== "INPUT") {
    return null
  }

  if (tag === "INPUT" && isPasswordField(el)) {
    return null
  }

  try {
    const editable = el as HTMLInputElement | HTMLTextAreaElement
    const start = editable.selectionStart
    const end = editable.selectionEnd
    const value = editable.value
    if (
      typeof start === "number" &&
      typeof end === "number" &&
      end > start &&
      typeof value === "string"
    ) {
      return value.slice(start, end)
    }
  } catch {
    return null
  }

  return null
}

export function extractCopyTextFromEvent(
  event: Pick<ClipboardEvent, "clipboardData" | "target">,
  doc: Document | undefined = typeof document !== "undefined"
    ? document
    : undefined,
  win: Window | undefined = typeof window !== "undefined" ? window : undefined
): string | null {
  const targetEl =
    event.target && typeof (event.target as Element).tagName === "string"
      ? (event.target as Element)
      : null
  const activeEl = getDeepActiveElement(doc)

  if (isPasswordField(targetEl) || isPasswordField(activeEl)) {
    return null
  }

  const fromEvent = event.clipboardData?.getData("text/plain")
  if (fromEvent && fromEvent.trim().length > 0) {
    return fromEvent
  }

  const fromEditable =
    extractEditableSelection(targetEl) ?? extractEditableSelection(activeEl)
  if (fromEditable && fromEditable.trim().length > 0) {
    return fromEditable
  }

  const selection = win?.getSelection?.()?.toString()
  if (selection && selection.trim().length > 0) {
    return selection
  }

  return null
}
