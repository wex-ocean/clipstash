# Clipstash

Local-first clipboard history for Chrome — search, pin, and reuse copied snippets on your device with no servers and no accounts.

## Features

- **Automatic in-browser copy capture:** Saves text copied on HTTP and HTTPS web pages via keyboard copy (`Ctrl+C` / `Cmd+C`), `<input>` and `<textarea>` selections, and `navigator.clipboard.writeText()` copy buttons (such as GitHub, code blocks, and AI chat copy buttons).
- **Verbatim code preservation:** Keeps leading indentation and line breaks intact without trimming copied text.
- **Password field protection:** Automatically skips `<input type="password">` and `autocomplete="current-password"` / `"new-password"` fields (including inside open shadow DOMs).
- **Smart history management:**
  - Re-copied snippets move back to the top instead of creating duplicates.
  - Configurable unpinned history limit (`10–500`, default `100`).
  - **Pinned items** never count toward the limit and are never evicted.
  - Live updates while the popup is open.
- **Search, export & import:** Instant search across snippet text and source URLs, plus versioned JSON export/import with schema validation and duplicate detection (5 MB / 5,000-item safety caps).
- **Privacy controls:** Pause/resume capture anytime, exclude sensitive domains or wildcard patterns (`*.bank.com`), or disable saving source URLs.

> **Scope note:** Clipstash captures text copied inside HTTP/HTTPS tabs in Chrome. It does not read your system clipboard from desktop applications outside Chrome, `chrome://` internal pages, PDFs, or the Chrome Web Store.

## Installation

### From Chrome Web Store (once published)

Install **Clipstash** from the Chrome Web Store, then pin its toolbar icon for one-click access.

### Load locally (developer mode)

1. Install dependencies and build:
   ```bash
   pnpm install --frozen-lockfile
   pnpm build
   ```
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select `build/chrome-mv3-prod`.

## Usage & Keyboard Shortcuts

- **Open Clipstash popup:** `Alt+Shift+V` (or click the toolbar icon)
- **Pause / resume capture:** `Alt+Shift+P` (or click **Pause** / **Resume** in the popup or options page)

You can customize these shortcuts anytime at `chrome://extensions/shortcuts`.

## Settings

Open Settings via the gear icon or **Settings** link in the popup:

- **Pause capture:** Temporarily stops recording new copies (shows an `OFF` badge on the extension icon).
- **History limit (unpinned items):** Set between `10` and `500` items (default `100`). Pinned items are always preserved.
- **Don't store source URLs:** Save only the copied text without recording the page URL.
- **Excluded sites:** One domain or wildcard per line (e.g. `*.bank.com`, `1password.com`, `mail.google.com`).

## Privacy

All clipboard history and settings stay on your device in Chrome's local IndexedDB and `chrome.storage.local`. Nothing is ever transmitted over the network. See [PRIVACY.md](./PRIVACY.md) for full details.

## Development & Testing

```bash
pnpm install        # Install dependencies
pnpm dev            # Run Plasmo dev build with HMR
pnpm build          # Create production bundle in build/chrome-mv3-prod
pnpm package        # Package build/chrome-mv3-prod.zip
pnpm typecheck      # Run TypeScript check (tsc --noEmit)
pnpm lint           # Run ESLint
pnpm format         # Format codebase with Prettier
pnpm format:check   # Verify Prettier formatting
pnpm test           # Run Vitest unit tests (with fake-indexeddb)
pnpm test:watch     # Run Vitest in watch mode
pnpm test:e2e       # Run Playwright MV3 end-to-end smoke test
```

## Support

Maintained by **SecLepton** — for bug reports or support, contact `devoceean88@gmail.com`.
