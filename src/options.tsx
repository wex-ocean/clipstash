import { useEffect, useMemo, useState, type FormEvent } from "react"

import {
  ClipstashLogoIcon,
  PauseIcon,
  PlayIcon,
  ShieldIcon,
  SparkIcon
} from "./components/icons"
import { updateSettingsViaBackground } from "./services/settings-client"
import { loadSettings, subscribeToSettings } from "./services/settings-storage"
import {
  MAX_HISTORY_ITEMS_LIMIT,
  MIN_HISTORY_ITEMS_LIMIT
} from "./shared/limits"
import {
  DEFAULT_SETTINGS,
  parseExcludedSitesInput,
  type ClipstashSettings
} from "./shared/settings"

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
  const [excludedSitesInput, setExcludedSitesInput] = useState("")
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
        setExcludedSitesInput(loaded.excludedSites.join("\n"))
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

  const parsedExcluded = useMemo(
    () => parseExcludedSitesInput(excludedSitesInput),
    [excludedSitesInput]
  )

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

  async function handleSave(event: FormEvent) {
    event.preventDefault()

    if (parsedExcluded.invalid.length > 0) {
      setStatusMessage(
        `Invalid site pattern${parsedExcluded.invalid.length === 1 ? "" : "s"}: ${parsedExcluded.invalid.join(", ")}`
      )
      setStatusTone("error")
      return
    }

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
          excludedSites: parsedExcluded.valid,
          hasSeenOnboarding: true
        })

      setSettings(updated)
      setHistoryLimitInput(String(updated.historyLimit))
      setDontStoreSourceUrls(updated.dontStoreSourceUrls)
      setExcludedSitesInput(updated.excludedSites.join("\n"))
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
      setExcludedSitesInput("")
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
    <div className="min-h-screen bg-[#0B0B12] px-4 py-10 text-white">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="rounded-[28px] border border-white/10 bg-gradient-to-br from-[#24124D]/95 via-[#1A103D]/90 to-[#0B0B12]/95 p-6 shadow-[0_32px_80px_rgba(7,8,18,0.85)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-[20px] bg-white/10 ring-1 ring-white/10 shadow-[0_14px_40px_rgba(77,163,255,0.16)]">
                <ClipstashLogoIcon className="h-8 w-8" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">
                  Clipstash Settings
                </h1>
                <p className="mt-1 text-xs font-medium uppercase tracking-[0.26em] text-slate-300">
                  Local-first clipboard privacy & limits
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.paused}
              disabled={isTogglingPause}
              onClick={handlePauseToggle}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition duration-200 disabled:opacity-60 ${
                settings.paused
                  ? "border-[#FF5C8A]/40 bg-[#2F102A] text-[#FFC6D1] hover:bg-[#3B1638]"
                  : "border-[#4DA3FF]/30 bg-[#14101E] text-[#DDE9FF] hover:border-[#6BCBFF]/50 hover:bg-[#1A1134]"
              }`}>
              {settings.paused ? (
                <>
                  <PlayIcon className="h-3.5 w-3.5 text-[#FF7BA2]" />
                  Capture paused (Click to resume)
                </>
              ) : (
                <>
                  <PauseIcon className="h-3.5 w-3.5 text-[#6BCBFF]" />
                  Capture active (Pause)
                </>
              )}
            </button>
          </div>
        </header>

        {showWelcome ? (
          <section
            aria-label="Welcome to Clipstash"
            className="rounded-[24px] border border-[#4DA3FF]/30 bg-gradient-to-br from-[#121933]/95 to-[#14101E]/95 p-6 shadow-[0_24px_70px_rgba(77,163,255,0.14)]">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[16px] bg-[#4DA3FF]/15 text-[#6BCBFF]">
                <ShieldIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold text-white">
                  Welcome to Clipstash — everything stays local
                </h2>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                  <li>
                    <strong className="text-white">
                      100% local & private:
                    </strong>{" "}
                    Your clipboard history is stored only in Chrome&apos;s
                    IndexedDB on this device. No cloud sync, no account, and no
                    external servers.
                  </li>
                  <li>
                    <strong className="text-white">What is captured:</strong>{" "}
                    Text copied on web pages (via keyboard copy, input/textarea
                    selections, and copy buttons). Password fields are skipped
                    automatically.
                  </li>
                  <li>
                    <strong className="text-white">
                      You&apos;re in control:
                    </strong>{" "}
                    Pause capture anytime from the popup or{" "}
                    <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-[#93D8FF]">
                      Alt+Shift+P
                    </kbd>
                    , exclude sensitive domains below, or stop storing source
                    URLs.
                  </li>
                </ul>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleDismissWelcome}
                    className="rounded-full bg-gradient-to-r from-[#4DA3FF] to-[#6BCBFF] px-5 py-2 text-xs font-semibold text-[#04172F] shadow-[0_12px_30px_rgba(77,163,255,0.25)] transition hover:brightness-105">
                    Got it
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-[20px] border px-4 py-3 text-sm ${
              statusTone === "success"
                ? "border-[#4DA3FF]/30 bg-[#0F172A]/90 text-[#B9E3FF]"
                : statusTone === "error"
                  ? "border-[#FF5C8A]/30 bg-[#30132A]/95 text-[#FFC6D1]"
                  : "border-white/10 bg-[#14101E]/90 text-slate-200"
            }`}>
            <SparkIcon className="h-4 w-4 shrink-0 text-[#4DA3FF]" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-[24px] border border-white/10 bg-[#14101E]/90 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.3)]">
          <div>
            <label
              htmlFor="history-limit"
              className="block text-sm font-semibold text-white">
              History limit (unpinned items)
            </label>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Maximum recent unpinned items kept ({MIN_HISTORY_ITEMS_LIMIT}–
              {MAX_HISTORY_ITEMS_LIMIT}). Pinned items never count toward this
              limit and are never trimmed.
            </p>
            <input
              id="history-limit"
              type="number"
              min={MIN_HISTORY_ITEMS_LIMIT}
              max={MAX_HISTORY_ITEMS_LIMIT}
              value={historyLimitInput}
              onChange={(event) => setHistoryLimitInput(event.target.value)}
              className="mt-3 w-36 rounded-[14px] border border-white/10 bg-[#0B0B12] px-3.5 py-2 text-sm text-white focus:border-[#4DA3FF]/50"
            />
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-white/10 pt-5">
            <div>
              <span
                id="dont-store-urls-label"
                className="block text-sm font-semibold text-white">
                Don&apos;t store source URLs
              </span>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                When enabled, new copies save only the copied text without
                recording which page URL it came from.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-labelledby="dont-store-urls-label"
              aria-checked={dontStoreSourceUrls}
              onClick={() => setDontStoreSourceUrls((current) => !current)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                dontStoreSourceUrls ? "bg-[#4DA3FF]" : "bg-white/15"
              }`}>
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                  dontStoreSourceUrls ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="border-t border-white/10 pt-5">
            <label
              htmlFor="excluded-sites"
              className="block text-sm font-semibold text-white">
              Excluded sites
            </label>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Enter one domain or wildcard pattern per line (or
              comma-separated). Example:{" "}
              <code className="text-[#93D8FF]">*.bank.com</code> excludes both{" "}
              <code className="text-slate-300">bank.com</code> and all
              subdomains like{" "}
              <code className="text-slate-300">app.bank.com</code>.
            </p>
            <textarea
              id="excluded-sites"
              rows={5}
              value={excludedSitesInput}
              onChange={(event) => setExcludedSitesInput(event.target.value)}
              placeholder={"e.g.\n*.bank.com\n1password.com\nmail.google.com"}
              className="mt-3 w-full rounded-[16px] border border-white/10 bg-[#0B0B12] p-3.5 font-mono text-xs leading-6 text-slate-100 placeholder:text-slate-500 focus:border-[#4DA3FF]/50"
            />
            {parsedExcluded.invalid.length > 0 ? (
              <p className="mt-2 text-xs text-[#FFB3CA]">
                Invalid pattern
                {parsedExcluded.invalid.length === 1 ? "" : "s"}:{" "}
                {parsedExcluded.invalid.join(", ")}
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                {parsedExcluded.valid.length} valid exclusion pattern
                {parsedExcluded.valid.length === 1 ? "" : "s"}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-full bg-gradient-to-r from-[#4DA3FF] to-[#6BCBFF] px-5 py-2.5 text-xs font-semibold text-[#04172F] shadow-[0_14px_35px_rgba(77,163,255,0.25)] transition hover:brightness-105 disabled:opacity-60">
              {isSaving ? "Saving..." : "Save settings"}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleResetDefaults}
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-60">
              Reset to defaults
            </button>
          </div>
        </form>

        <section className="rounded-[24px] border border-white/10 bg-[#14101E]/90 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.3)]">
          <h2 className="text-sm font-semibold text-white">
            Keyboard shortcuts
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Default browser shortcuts (customize anytime at{" "}
            <code className="text-slate-300">
              chrome://extensions/shortcuts
            </code>
            ):
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-[16px] border border-white/10 bg-[#0B0B12] px-4 py-3">
              <span className="text-xs text-slate-300">Open Clipstash</span>
              <kbd className="rounded bg-white/10 px-2 py-1 text-xs font-semibold text-[#93D8FF]">
                Alt+Shift+V
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-[16px] border border-white/10 bg-[#0B0B12] px-4 py-3">
              <span className="text-xs text-slate-300">
                Pause / resume capture
              </span>
              <kbd className="rounded bg-white/10 px-2 py-1 text-xs font-semibold text-[#93D8FF]">
                Alt+Shift+P
              </kbd>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default IndexOptions
