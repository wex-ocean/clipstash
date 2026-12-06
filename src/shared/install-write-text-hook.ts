export function installWriteTextHook(
  eventName: string,
  maxChars: number
): void {
  const win = window as unknown as Record<string, unknown>
  const patchFlag = "__clipstashWriteTextPatched__"
  if (win[patchFlag]) {
    return
  }

  const clipboardProto =
    typeof Clipboard !== "undefined" && Clipboard.prototype
      ? Clipboard.prototype
      : typeof navigator !== "undefined" && navigator.clipboard
        ? Object.getPrototypeOf(navigator.clipboard)
        : null

  if (!clipboardProto || typeof clipboardProto.writeText !== "function") {
    return
  }

  function isActivePasswordField(): boolean {
    if (typeof document === "undefined") {
      return false
    }

    let active: Element | null = document.activeElement
    while (active && active.shadowRoot && active.shadowRoot.activeElement) {
      active = active.shadowRoot.activeElement
    }

    if (!active || typeof active.tagName !== "string") {
      return false
    }

    if (active.tagName.toUpperCase() !== "INPUT") {
      return false
    }

    const input = active as HTMLInputElement
    const propType =
      typeof input.type === "string" ? input.type.toLowerCase() : ""
    if (propType === "password") {
      return true
    }

    const attrType =
      typeof active.getAttribute === "function"
        ? (active.getAttribute("type") || "").toLowerCase()
        : ""
    if (attrType === "password") {
      return true
    }

    const autocomplete =
      typeof active.getAttribute === "function"
        ? (active.getAttribute("autocomplete") || "").toLowerCase()
        : ""
    return (
      autocomplete.indexOf("current-password") !== -1 ||
      autocomplete.indexOf("new-password") !== -1
    )
  }

  const originalWriteText = clipboardProto.writeText

  function patchedWriteText(this: Clipboard, data: string): Promise<void> {
    const isPassword = isActivePasswordField()
    const promise = originalWriteText.call(this, data)

    if (data !== undefined && data !== null) {
      const text = typeof data === "string" ? data : String(data)
      if (
        !isPassword &&
        typeof text === "string" &&
        text.trim().length > 0 &&
        text.length <= maxChars
      ) {
        Promise.resolve(promise).then(
          function () {
            window.dispatchEvent(new CustomEvent(eventName, { detail: text }))
          },
          function () {
            // Ignore failed clipboard write; caller receives original rejection.
          }
        )
      }
    }

    return promise
  }

  try {
    Object.defineProperty(clipboardProto, "writeText", {
      value: patchedWriteText,
      writable: true,
      configurable: true
    })
    win[patchFlag] = true
  } catch {
    try {
      clipboardProto.writeText = patchedWriteText
      win[patchFlag] = true
    } catch {
      // Clipboard.prototype is non-configurable/non-writable on this page.
    }
  }
}
