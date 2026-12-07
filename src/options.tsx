import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react"

import { ClipstashLogoIcon } from "./components/icons"
import { SettingsSection } from "./components/settings-section"
import { updateSettingsViaBackground } from "./services/settings-client"
import { loadSettings, subscribeToSettings } from "./services/settings-storage"
import {
  MAX_EXCLUDED_SITES,
  MAX_HISTORY_ITEMS_LIMIT,
  MIN_HISTORY_ITEMS_LIMIT
} from "./shared/limits"
import { DEFAULT_SETTINGS, type ClipstashSettings } from "./shared/settings"
import { normalizeSitePattern } from "./shared/site-exclusion"

import "./styles/globals.css"

function IndexOptions() {
  const [settings, setSettings] = useState<ClipstashSettings>(DEFAULT_SETTINGS)
  const [isLoaded, setIsLoaded] = useState(false)
  const [showWelcomeQuery, setShowWelcomeQuery] = useState(() => {
    if (typeof window === "undefined") {
      return false
    }
    return new URLSearchParams(window.location.search).get("welcome") === "1"
  })

  const [historyLimitInput, setHistoryLimitInput] = useState(
    String(DEFAULT_SETTINGS.historyLimit)
  )
  const [dontStoreSourceUrls, setDontStoreSourceUrls] = useState(
    DEFAULT_SETTINGS.dontStoreSourceUrls
  )
  const [excludedSites, setExcludedSites] = useState<string[]>([])
  const [siteInput, setSiteInput] = useState("")
  const [siteError, setSiteError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isTogglingPause, setIsTogglingPause] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<"info" | "success" | "error">(
    "info"
  )

  useEffect(() => {
    let active = true

    loadSettings()
      .then((loaded) => {
        if (!active) return
        setSettings(loaded)
        setHistoryLimitInput(String(loaded.historyLimit))
        setDontStoreSourceUrls(loaded.dontStoreSourceUrls)
        setExcludedSites(loaded.excludedSites)
        setIsLoaded(true)
      })
      .catch(() => {
        if (!active) return
        setIsLoaded(true)
      })

    const unsubscribe = subscribeToSettings((updated) => {
      setSettings(updated)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const showWelcome =
    showWelcomeQuery || (isLoaded && !settings.hasSeenOnboarding)

  async function handleDismissWelcome() {
    try {
      const { settings: updated } = await updateSettingsViaBackground({
        hasSeenOnboarding: true
      })
      setSettings(updated)
      setShowWelcomeQuery(false)
      if (typeof window !== "undefined" && window.location.search) {
        window.history.replaceState(null, "", window.location.pathname)
      }
    } catch (error) {
      setStatusMessage(
        error instanceof Error
          ? error.message
          : "Unable to update welcome state"
      )
      setStatusTone("error")
    }
  }

  async function handlePauseToggle() {
    setIsTogglingPause(true)
    try {
      const { settings: updated } = await updateSettingsViaBackground({
        paused: !settings.paused
      })
      setSettings(updated)
      setStatusMessage(
        updated.paused
          ? "Clipboard capture paused."
          : "Clipboard capture resumed."
      )
      setStatusTone("info")
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Unable to update pause state"
      )
      setStatusTone("error")
    } finally {
      setIsTogglingPause(false)
    }
  }

  function handleAddExcludedSite() {
    const trimmed = siteInput.trim()
    if (!trimmed) {
      setSiteError("Enter a domain or wildcard pattern such as *.bank.com.")
      return
    }

    const normalized = normalizeSitePattern(trimmed)
    if (!normalized) {
      setSiteError("Invalid domain pattern. Try domain.com or *.domain.com.")
      return
    }

    if (excludedSites.includes(normalized)) {
      setSiteError(`${normalized} is already excluded.`)
      return
    }

    if (excludedSites.length >= MAX_EXCLUDED_SITES) {
      setSiteError(`Maximum of ${MAX_EXCLUDED_SITES} excluded sites reached.`)
      return
    }

    setExcludedSites((current) => [...current, normalized])
    setSiteInput("")
    setSiteError(null)
  }

  function handleRemoveExcludedSite(pattern: string) {
    setExcludedSites((current) => current.filter((item) => item !== pattern))
    setSiteError(null)
  }

  function handleSiteInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault()
      handleAddExcludedSite()
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()

    const numericLimit = Number(historyLimitInput.trim())
    if (
      !Number.isFinite(numericLimit) ||
      numericLimit < MIN_HISTORY_ITEMS_LIMIT ||
      numericLimit > MAX_HISTORY_ITEMS_LIMIT
    ) {
      setStatusMessage(
        `History limit must be between ${MIN_HISTORY_ITEMS_LIMIT} and ${MAX_HISTORY_ITEMS_LIMIT}.`
      )
      setStatusTone("error")
      return
    }

    setIsSaving(true)
    try {
      const { settings: updated, prunedCount } =
        await updateSettingsViaBackground({
          historyLimit: Math.round(numericLimit),
          dontStoreSourceUrls,
          excludedSites,
          hasSeenOnboarding: true
        })

      setSettings(updated)
      setHistoryLimitInput(String(updated.historyLimit))
      setDontStoreSourceUrls(updated.dontStoreSourceUrls)
      setExcludedSites(updated.excludedSites)
      setShowWelcomeQuery(false)

      if (prunedCount > 0) {
        setStatusMessage(
          `Settings saved. Removed ${prunedCount} older unpinned item${prunedCount === 1 ? "" : "s"} to match the new limit (pinned items kept).`
        )
      } else {
        setStatusMessage("Settings saved.")
      }
      setStatusTone("success")
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Failed to save settings"
      )
      setStatusTone("error")
    } finally {
      setIsSaving(false)
    }
  }

  async function handleResetDefaults() {
    setIsSaving(true)
    try {
      const { settings: updated } = await updateSettingsViaBackground({
        historyLimit: DEFAULT_SETTINGS.historyLimit,
        excludedSites: [],
        paused: false,
        dontStoreSourceUrls: false,
        hasSeenOnboarding: true
      })

      setSettings(updated)
      setHistoryLimitInput(String(updated.historyLimit))
      setDontStoreSourceUrls(updated.dontStoreSourceUrls)
      setExcludedSites([])
      setSiteInput("")
      setSiteError(null)
      setStatusMessage("Settings reset to defaults.")
      setStatusTone("info")
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Failed to reset settings"
      )
      setStatusTone("error")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-6 py-8 text-primary">
      <div className="mx-auto max-w-[600px] space-y-6">
        <header className="flex items-center justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-2.5">
            <ClipstashLogoIcon className="h-6 w-6 shrink-0" />
            <div>
              <h1 className="text-[16px] font-semibold tracking-tight text-primary">
                Clipstash Settings
              </h1>
              <p className="text-[12px] text-secondary">
                Local-only clipboard history preferences
              </p>
            </div>
          </div>

          <span
            className={`text-[12px] font-medium ${
              settings.paused ? "text-warning-text" : "text-secondary"
            }`}>
            {settings.paused ? "Capture paused" : "Capture active"}
          </span>
        </header>

        {showWelcome ? (
          <section
            aria-label="First-run privacy notice"
            className="rounded-lg border border-border-strong bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-primary">
              Everything stays on your device
            </h2>
            <p className="mt-1.5 text-[12px] leading-5 text-secondary">
              Clipstash saves text copied on HTTP/HTTPS pages into Chrome&apos;s
              local IndexedDB with no accounts, servers, or analytics. Password
              fields are skipped automatically, and you can pause capture or
              exclude sensitive domains below.
            </p>
            <div className="mt-3">
              <button
                type="button"
                onClick={handleDismissWelcome}
                className="rounded-md bg-accent px-3 py-1.5 text-[12px] font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover">
                Got it
              </button>
            </div>
          </section>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-md border px-3.5 py-2 text-[12px] ${
              statusTone === "error"
                ? "border-danger bg-danger-soft text-danger-text"
                : statusTone === "success"
                  ? "border-border-strong bg-surface text-success-text"
                  : "border-border-subtle bg-surface text-primary"
            }`}>
            {statusMessage}
          </div>
        ) : null}

        <form onSubmit={handleSave} className="space-y-6">
          <SettingsSection
            title="Capture"
            description="Control when Clipstash records copies and what metadata is saved.">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <span
                  id="pause-capture-label"
                  className="block text-[13px] font-medium text-primary">
                  Pause capture
                </span>
                <p className="mt-0.5 text-[12px] text-secondary">
                  Temporarily stop saving copied text (or press Alt+Shift+P).
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-labelledby="pause-capture-label"
                aria-checked={settings.paused}
                disabled={isTogglingPause}
                onClick={handlePauseToggle}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-50 ${
                  settings.paused ? "bg-accent" : "bg-border-strong"
                }`}>
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-accent-fg transition-transform duration-150 ${
                    settings.paused ? "translate-x-[18px]" : "translate-x-[3px]"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <span
                  id="dont-store-urls-label"
                  className="block text-[13px] font-medium text-primary">
                  Don&apos;t store source URLs
                </span>
                <p className="mt-0.5 text-[12px] text-secondary">
                  Save only the copied text without recording the page URL.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-labelledby="dont-store-urls-label"
                aria-checked={dontStoreSourceUrls}
                onClick={() => setDontStoreSourceUrls((current) => !current)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 ${
                  dontStoreSourceUrls ? "bg-accent" : "bg-border-strong"
                }`}>
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-accent-fg transition-transform duration-150 ${
                    dontStoreSourceUrls
                      ? "translate-x-[18px]"
                      : "translate-x-[3px]"
                  }`}
                />
              </button>
            </div>
          </SettingsSection>

          <SettingsSection
            title="History"
            description="Pinned items never count toward the limit and are never removed.">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <label
                  htmlFor="history-limit"
                  className="block text-[13px] font-medium text-primary">
                  History limit (unpinned items)
                </label>
                <p className="mt-0.5 text-[12px] text-secondary">
                  Allowed range: {MIN_HISTORY_ITEMS_LIMIT} to{" "}
                  {MAX_HISTORY_ITEMS_LIMIT} items.
                </p>
              </div>
              <input
                id="history-limit"
                type="number"
                min={MIN_HISTORY_ITEMS_LIMIT}
                max={MAX_HISTORY_ITEMS_LIMIT}
                value={historyLimitInput}
                onChange={(event) => setHistoryLimitInput(event.target.value)}
                className="h-8 w-24 rounded-md border border-border-subtle bg-canvas px-2.5 text-[13px] tabular-nums text-primary focus:border-accent"
              />
            </div>
          </SettingsSection>

          <SettingsSection
            title="Excluded sites"
            description="Copies on matching domains or wildcard subdomains (e.g. *.bank.com) are ignored.">
            <div className="space-y-2 p-4">
              <div className="flex items-center gap-2">
                <input
                  id="excluded-site-input"
                  type="text"
                  value={siteInput}
                  onChange={(event) => {
                    setSiteInput(event.target.value)
                    if (siteError) setSiteError(null)
                  }}
                  onKeyDown={handleSiteInputKeyDown}
                  placeholder="e.g. *.bank.com or 1password.com"
                  aria-label="Add excluded site domain"
                  className="h-8 flex-1 rounded-md border border-border-subtle bg-canvas px-2.5 font-mono text-[12px] text-primary placeholder:font-sans placeholder:text-muted focus:border-accent"
                />
                <button
                  type="button"
                  onClick={handleAddExcludedSite}
                  className="h-8 rounded-md border border-border-subtle bg-subtle px-3 text-[12px] font-medium text-primary transition-colors duration-150 hover:bg-hover">
                  Add
                </button>
              </div>

              {siteError ? (
                <p role="alert" className="text-[12px] text-danger-text">
                  {siteError}
                </p>
              ) : null}
            </div>

            {excludedSites.length === 0 ? (
              <p className="px-4 py-3 text-[12px] text-muted">
                No excluded sites.
              </p>
            ) : (
              <ul
                aria-label="Excluded sites list"
                className="divide-y divide-border-subtle">
                {excludedSites.map((pattern) => (
                  <li
                    key={pattern}
                    className="flex items-center justify-between gap-3 px-4 py-2">
                    <span className="truncate font-mono text-[12px] text-primary">
                      {pattern}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExcludedSite(pattern)}
                      aria-label={`Remove ${pattern}`}
                      className="shrink-0 rounded px-2 py-1 text-[12px] text-secondary transition-colors duration-150 hover:bg-danger-soft hover:text-danger-text">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SettingsSection>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-md bg-accent px-4 py-2 text-[12px] font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50">
              {isSaving ? "Saving..." : "Save settings"}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleResetDefaults}
              className="rounded-md border border-border-subtle bg-surface px-3.5 py-2 text-[12px] font-medium text-secondary transition-colors duration-150 hover:bg-hover hover:text-primary disabled:opacity-50">
              Reset to defaults
            </button>
          </div>
        </form>

        <SettingsSection
          title="Keyboard shortcuts"
          description="Customize browser-wide shortcuts at chrome://extensions/shortcuts.">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-border-subtle text-muted">
                <th className="px-4 py-2 font-medium">Action</th>
                <th className="px-4 py-2 text-right font-medium">Shortcut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              <tr>
                <td className="px-4 py-2 text-primary">Open Clipstash popup</td>
                <td className="px-4 py-2 text-right">
                  <kbd className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-secondary">
                    Alt+Shift+V
                  </kbd>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-primary">
                  Pause or resume capture
                </td>
                <td className="px-4 py-2 text-right">
                  <kbd className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-secondary">
                    Alt+Shift+P
                  </kbd>
                </td>
              </tr>
            </tbody>
          </table>
        </SettingsSection>
      </div>
    </div>
  )
}

export default IndexOptions
