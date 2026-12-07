# Chrome Web Store Listing & Disclosures (Clipstash v1.0.0)

Use the fields below when filling out the Chrome Web Store Developer Dashboard.

> **Before submitting:** Host `PRIVACY.md` at a public URL (for example via GitHub Pages or the public repository link `https://github.com/wex-ocean/clipstash/blob/main/PRIVACY.md` once pushed) and enter that URL in the **Privacy policy** field.

---

## 1. Store Listing Tab

- **Extension name:** `Clipstash`
- **Author / Publisher:** `SecLepton`
- **Support email:** `devoceean88@gmail.com`
- **Category:** `Productivity`
- **Language:** `English`

### Short Description (129 / 132 characters)

```text
Local-first clipboard history for Chrome — search, pin, and reuse copied snippets on your device with no servers and no accounts.
```

### Detailed Description

```text
Clipstash keeps a fast, searchable history of the text you copy in Chrome — 100% locally on your device, with no accounts, no cloud sync, and no external servers.

WHY CLIPSTASH?
• Captures everyday copies automatically: Works with keyboard copy (Ctrl+C / Cmd+C), text inside <input> and <textarea> fields, and modern "Copy" buttons powered by navigator.clipboard.writeText() (such as GitHub, documentation code blocks, and AI chats).
• Preserves code formatting: Saves leading indentation and line breaks verbatim without trimming.
• Live popup updates: Keep the popup open or pop it open anytime with Alt+Shift+V to search, pin, or re-copy snippets instantly.
• Protect what matters: Pin important snippets so they stay at the top and never get pruned when older unpinned items rotate out.
• Local JSON backup: Export your history to JSON or import backups anytime with built-in duplicate detection and validation.

PRIVACY & CONTROL FIRST
• 100% on-device storage: Everything stays inside your browser's local IndexedDB and chrome.storage.local. Zero telemetry, zero analytics, zero network uploads.
• Password fields skipped: Automatically ignores <input type="password"> and password-autocomplete fields.
• Quick pause: Press Alt+Shift+P or click Pause in the popup (an "OFF" badge shows when paused).
• Site exclusions: Block sensitive domains or wildcard patterns (e.g. *.bank.com) in Settings.
• Optional URL stripping: Enable "Don't store source URLs" to save copied text without recording page URLs.

SCOPE NOTE
Clipstash captures plain text copied on HTTP and HTTPS web pages in Chrome. It does not read your system clipboard from desktop apps outside Chrome, chrome:// pages, PDFs, or the Chrome Web Store.

Support: devoceean88@gmail.com
```

---

## 2. Privacy Practices Tab

### Single-Purpose Description

```text
Clipstash provides a local-only, searchable in-browser clipboard history so Chrome users can view, pin, search, export, import, and re-copy text snippets they copied while browsing HTTP and HTTPS web pages.
```

### Permission Justifications

- **`scripting`:**
  Used for two user-facing clipboard capture behaviors: (1) injecting the content script and `navigator.clipboard.writeText` bridge into already-open HTTP/HTTPS tabs right after install or update so users do not have to manually reload every tab for capture to work, and (2) registering the `MAIN`-world bridge (`clipboard-write-bridge`) that relays modern web "Copy" button calls (`navigator.clipboard.writeText()`) to the extension. Never used to alter page content or execute remote code.

- **`storage`:**
  Used strictly with `chrome.storage.local` to persist the user's local extension preferences: history size limit, excluded domain patterns, pause state, "Don't store source URLs" toggle, and first-run welcome dismissal. Synced between the background worker, popup, and options page without any external servers.

- **Host permissions (`http://*/*` and `https://*/*`):**
  Required so Clipstash can capture text copies initiated by the user on any HTTP/HTTPS website they browse (and inject into already-open HTTP/HTTPS tabs on install/update). Sensitive domains can be excluded by the user in Settings, and password inputs are always skipped. Clipstash makes zero network requests to any host.

- **Remote code certification:**
  **No, I am not using Remote code.** All JavaScript, CSS, and assets are bundled directly inside the extension package (`chrome-mv3-prod.zip`).

---

## 3. Data Usage Disclosures

- **Does Clipstash collect or transmit user data to remote servers?** **No.** All data stays locally inside the user's Chrome profile (`IndexedDB` and `chrome.storage.local`).
- **Website content (text & page URLs stored locally on-device):**
  If declaring local on-device handling under Chrome Web Store's disclosure categories, note:
  - **Website content** (copied plain text snippets and, unless disabled by the user, the source HTTP/HTTPS URL where the copy occurred) is processed and stored **strictly locally on the user's device** solely to provide the clipboard history feature.
  - **Collected?** Check **Website content** only if treating local browser storage as collection, or follow the dashboard's current guidance that local-only storage used exclusively for the core feature is disclosed transparently with the **Privacy Policy** URL (`PRIVACY.md`). In either case, **none** of the data leaves the user's device.
- **Data-use certifications (check all three):**
  1. I do not sell or transfer user data to third parties, outside of the approved use cases. ✅
  2. I do not use or transfer user data for purposes that are unrelated to my item's single purpose. ✅
  3. I do not use or transfer user data to determine creditworthiness or for lending purposes. ✅
