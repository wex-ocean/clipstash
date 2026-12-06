import {
  DEFAULT_SETTINGS,
  sanitizeSettings,
  SETTINGS_STORAGE_KEY,
  type ClipstashSettings
} from "../shared/settings"

export async function loadSettings(): Promise<ClipstashSettings> {
  if (typeof chrome === "undefined" || !chrome.storage?.local) {
    return {
      ...DEFAULT_SETTINGS,
      excludedSites: [...DEFAULT_SETTINGS.excludedSites]
    }
  }

  try {
    const result = await chrome.storage.local.get(SETTINGS_STORAGE_KEY)
    return sanitizeSettings(result?.[SETTINGS_STORAGE_KEY], DEFAULT_SETTINGS)
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      excludedSites: [...DEFAULT_SETTINGS.excludedSites]
    }
  }
}

export async function saveSettings(
  partial: Partial<ClipstashSettings>
): Promise<ClipstashSettings> {
  const current = await loadSettings()
  const next = sanitizeSettings({ ...current, ...partial }, current)

  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    await chrome.storage.local.set({ [SETTINGS_STORAGE_KEY]: next })
  }

  return next
}

export function subscribeToSettings(
  listener: (settings: ClipstashSettings) => void
): () => void {
  if (typeof chrome === "undefined" || !chrome.storage?.onChanged) {
    return () => {}
  }

  const handleChange = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string
  ) => {
    if (areaName !== "local" || !(SETTINGS_STORAGE_KEY in changes)) {
      return
    }
    listener(
      sanitizeSettings(
        changes[SETTINGS_STORAGE_KEY]?.newValue,
        DEFAULT_SETTINGS
      )
    )
  }

  chrome.storage.onChanged.addListener(handleChange)
  return () => {
    chrome.storage.onChanged.removeListener(handleChange)
  }
}
