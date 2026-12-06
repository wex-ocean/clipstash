import { describe, expect, it } from "vitest"

import { isInjectableUrl } from "../../src/services/tab-injection"
import {
  extractCopyTextFromEvent,
  extractEditableSelection,
  isPasswordField
} from "../../src/shared/capture-helpers"
import { installWriteTextHook } from "../../src/shared/install-write-text-hook"

describe("capture-helpers, writeText hook & tab-injection", () => {
  it("identifies password inputs by property, attribute, or autocomplete", () => {
    const makeInput = (
      props: Record<string, string> = {},
      attrs: Record<string, string> = {}
    ) =>
      ({
        tagName: "INPUT",
        type: props.type ?? "text",
        getAttribute: (name: string) => attrs[name] ?? null
      }) as unknown as Element

    expect(isPasswordField(makeInput({ type: "password" }))).toBe(true)
    expect(
      isPasswordField(makeInput({ type: "text" }, { type: "password" }))
    ).toBe(true)
    expect(
      isPasswordField(
        makeInput({ type: "text" }, { autocomplete: "current-password" })
      )
    ).toBe(true)
    expect(
      isPasswordField(
        makeInput({ type: "text" }, { autocomplete: "new-password" })
      )
    ).toBe(true)
    expect(isPasswordField(makeInput({ type: "text" }))).toBe(false)
    expect(
      isPasswordField({
        tagName: "TEXTAREA",
        type: "textarea",
        getAttribute: () => "password"
      } as unknown as Element)
    ).toBe(false)
    expect(isPasswordField(null)).toBe(false)
  })

  it("extracts untrimmed selections from inputs/textareas and skips password fields", () => {
    const textarea = {
      tagName: "TEXTAREA",
      value: "hello  const x = 1;\nworld",
      selectionStart: 5,
      selectionEnd: 20
    } as unknown as Element
    expect(extractEditableSelection(textarea)).toBe("  const x = 1;\n")

    const textInput = {
      tagName: "INPUT",
      type: "text",
      value: "  token_123  ",
      selectionStart: 0,
      selectionEnd: 13,
      getAttribute: () => null
    } as unknown as Element
    expect(extractEditableSelection(textInput)).toBe("  token_123  ")

    const emptySel = {
      tagName: "INPUT",
      type: "text",
      value: "abc",
      selectionStart: 2,
      selectionEnd: 2,
      getAttribute: () => null
    } as unknown as Element
    expect(extractEditableSelection(emptySel)).toBeNull()

    // Password field inside an open shadowRoot
    const shadowPwInput = {
      tagName: "INPUT",
      type: "password",
      value: "supersecret",
      selectionStart: 0,
      selectionEnd: 11,
      getAttribute: () => "password"
    } as unknown as Element
    const shadowHost = {
      tagName: "CUSTOM-LOGIN",
      shadowRoot: { activeElement: shadowPwInput }
    } as unknown as Element

    const docWithShadowPw = { activeElement: shadowHost } as unknown as Document
    const winWithSelection = {
      getSelection: () => ({ toString: () => "fallback selection" })
    } as unknown as Window

    expect(
      extractCopyTextFromEvent(
        {
          target: shadowHost,
          clipboardData: {
            getData: () => "clipboard data"
          } as unknown as DataTransfer
        },
        docWithShadowPw,
        winWithSelection
      )
    ).toBeNull()

    expect(
      extractCopyTextFromEvent(
        {
          target: shadowPwInput,
          clipboardData: { getData: () => "secret" } as unknown as DataTransfer
        },
        { activeElement: null } as unknown as Document,
        winWithSelection
      )
    ).toBeNull()

    const divEl = { tagName: "DIV" } as unknown as Element
    expect(
      extractCopyTextFromEvent(
        {
          target: divEl,
          clipboardData: { getData: () => "" } as unknown as DataTransfer
        },
        { activeElement: divEl } as unknown as Document,
        {
          getSelection: () => ({ toString: () => "  code line\n" })
        } as unknown as Window
      )
    ).toBe("  code line\n")
  })

  it("installWriteTextHook serializes with zero closure refs, preserves whitespace, and skips passwords", async () => {
    const dispatched: Array<{ type: string; detail: unknown }> = []
    let activeEl: Record<string, unknown> = { tagName: "BODY" }
    let shouldReject = false
    let writeCalls = 0

    class MockClipboard {
      writeText(_text: string) {
        writeCalls++
        if (shouldReject) {
          return Promise.reject(new Error("denied"))
        }
        return Promise.resolve()
      }
    }
    class MockCustomEvent {
      type: string
      detail: unknown
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type
        this.detail = init?.detail
      }
    }
    const mockWindow = {
      dispatchEvent(evt: { type: string; detail: unknown }) {
        dispatched.push(evt)
      }
    }
    const mockDocument = {
      get activeElement() {
        return activeEl
      }
    }
    const mockNavigator = {
      clipboard: new MockClipboard()
    }

    const fn = new Function(
      "window",
      "document",
      "navigator",
      "Clipboard",
      "CustomEvent",
      "eventName",
      "maxChars",
      `(${installWriteTextHook.toString()})(eventName, maxChars)`
    )

    fn(
      mockWindow,
      mockDocument,
      mockNavigator,
      MockClipboard,
      MockCustomEvent,
      "__clipstash_write_text__",
      100
    )
    fn(
      mockWindow,
      mockDocument,
      mockNavigator,
      MockClipboard,
      MockCustomEvent,
      "__clipstash_write_text__",
      100
    )

    await mockNavigator.clipboard.writeText("  code()\n  ")
    expect(dispatched).toHaveLength(1)
    expect(dispatched[0]).toEqual({
      type: "__clipstash_write_text__",
      detail: "  code()\n  "
    })

    activeEl = {
      tagName: "INPUT",
      type: "password",
      getAttribute: () => "password"
    }
    await mockNavigator.clipboard.writeText("myPassword123")
    expect(dispatched).toHaveLength(1)

    activeEl = { tagName: "BODY" }
    await mockNavigator.clipboard.writeText("   \n\t ")
    await mockNavigator.clipboard.writeText("a".repeat(101))
    expect(dispatched).toHaveLength(1)

    shouldReject = true
    await expect(mockNavigator.clipboard.writeText("ok")).rejects.toThrow(
      /denied/
    )
    expect(dispatched).toHaveLength(1)
    expect(writeCalls).toBe(5)
  })

  it("filters injectable tab URLs properly", () => {
    expect(isInjectableUrl("http://localhost:3000")).toBe(true)
    expect(isInjectableUrl("https://github.com/org/repo")).toBe(true)
    expect(isInjectableUrl("chrome://extensions")).toBe(false)
    expect(isInjectableUrl("about:blank")).toBe(false)
    expect(isInjectableUrl("file:///C:/a.txt")).toBe(false)
    expect(
      isInjectableUrl("https://chromewebstore.google.com/detail/foo")
    ).toBe(false)
    expect(
      isInjectableUrl("https://chrome.google.com/webstore/detail/foo")
    ).toBe(false)
    expect(isInjectableUrl(undefined)).toBe(false)
  })
})
