# Changelog

All notable changes to Clipstash will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-07

### Added

- Local-first clipboard history stored in IndexedDB (`clipstash`) via Dexie with live popup updates (`liveQuery` + background change broadcasts).
- Capture support for `copy` events, `<input>` / `<textarea>` selections via `selectionStart`/`selectionEnd`, and `navigator.clipboard.writeText()` copy buttons via a `MAIN`-world bridge.
- On-install and on-update injection into already-open HTTP/HTTPS tabs.
- Automatic skipping of password fields (`type="password"`, `autocomplete="current-password"`/`"new-password"`, including open shadow DOMs).
- Pin/unpin favorites, live search across text and source URLs, one-click re-copy, individual delete, and clear all history.
- Versioned JSON export and hardened import (5 MB file cap, 5,000-item limit, schema validation, field whitelisting, timestamp clamping, and accurate post-trim summaries).
- Options page (`options.html`) with configurable unpinned history limit (`10–500`), domain/wildcard site exclusion list (`*.bank.com`), pause/resume toggle, and don't-store-source-URLs preference.
- First-run onboarding privacy notice and popup privacy footer.
- Keyboard shortcuts via `chrome.commands`: `Alt+Shift+V` (open popup) and `Alt+Shift+P` (pause/resume capture with `OFF` badge indicator).
- Automated quality suite: ESLint, Prettier, TypeScript (`tsc --noEmit`), Vitest + `fake-indexeddb` unit tests, Playwright MV3 end-to-end smoke test, and GitHub Actions CI.

### Security & Privacy

- Narrowed `host_permissions` and content script `matches` to `http://*/*` and `https://*/*`.
- Enforced pause state, site exclusions, URL stripping, and size limits in the background service worker.
- Protected pinned items from history-limit eviction and preserved copied whitespace/indentation verbatim.
