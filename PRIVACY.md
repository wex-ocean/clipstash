# Privacy Policy for Clipstash

**Publisher:** SecLepton  
**Contact / Support:** devoceean88@gmail.com  
**Effective Date:** December 7, 2026

## Overview

Clipstash is a local-first Chrome extension designed to help you search, pin, and reuse text you copy while browsing. Your privacy is core to its design: **all clipboard data and settings stay exclusively on your device.**

## What Data Clipstash Stores Locally

When capture is active on an HTTP or HTTPS web page (and the site is not in your exclusion list), Clipstash stores the following data **only on your local device**:

1. **Copied text snippets:** Plain text you copy via keyboard shortcuts, context menus, input/textarea selections, or web copy buttons (stored in Chrome's local IndexedDB database `clipstash`), along with timestamps and pin status.
2. **Source page URLs (optional):** The URL of the page where the text was copied, so you can see and search where a snippet came from. You can turn this off anytime in Settings (**Don't store source URLs**).
3. **Extension settings:** Your preferences (history limit, excluded sites, pause state, URL-storage preference, and onboarding dismissal) stored in `chrome.storage.local`.

## Zero Data Transmission

- **No servers or accounts:** Clipstash does not operate any backend server, user account system, or cloud sync.
- **No network requests:** Clipstash never transmits, uploads, or shares your clipboard history, browsing URLs, or settings over the network.
- **No tracking or ads:** Clipstash uses zero analytics, zero telemetry, zero third-party SDKs, and zero advertising trackers.
- **No selling or sharing:** We never collect, sell, rent, or transfer user data to third parties.

## Built-In Privacy Safeguards

- **Password fields are skipped automatically:** Clipstash detects `<input type="password">` and `autocomplete="current-password"` / `"new-password"` fields (including inside open shadow DOMs) and ignores copies made from them.
- **Pause anytime:** Click **Pause** in the popup or press `Alt+Shift+P` to immediately pause all capture (an `OFF` badge appears on the extension icon).
- **Site exclusion list:** Add domains or wildcard patterns (such as `*.bank.com` or `1password.com`) in Settings to prevent Clipstash from capturing anything on those sites.
- **Strip source URLs:** Enable **Don't store source URLs** in Settings to store snippets without page URLs.
- **Size guardrails:** Snippets larger than 100,000 characters are skipped automatically.

## How to View, Export, or Delete Your Data

You have full control over your local data at all times:

- **Delete individual items:** Click **Delete** on any item in the popup.
- **Clear all history:** Click **Clear all** in the popup to erase all saved clipboard entries immediately.
- **Export / import locally:** Export a JSON backup file to your disk or import one back locally through **Actions**.
- **Complete removal:** Uninstalling Clipstash from `chrome://extensions` permanently deletes its local IndexedDB database and `chrome.storage.local` settings.

## Contact

If you have questions about this Privacy Policy or Clipstash, contact **SecLepton** at `devoceean88@gmail.com`.
