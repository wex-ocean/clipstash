import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  type ClipstashSettings
} from "../../../src/shared/settings"

type StorageChangeListener = (
  changes: Record<string, { oldValue?: unknown; newValue?: unknown }>,
  areaName: string
) => void

export interface MockChromeHandle {
  storageData: Record<string, unknown>
  sentMessages: unknown[]
  badgeState: { text: string; color: string | null }
  createdTabs: Array<{ url?: string }>
  reset: (initialSettings?: Partial<ClipstashSettings>) => void
}

export function installMockChrome(
  initialSettings?: Partial<ClipstashSettings>
): MockChromeHandle {
  const storageData: Record<string, unknown> = {}
  const sentMessages: unknown[] = []
  const createdTabs: Array<{ url?: string }> = []
  const listeners = new Set<StorageChangeListener>()
  const badgeState: { text: string; color: string | null } = {
    text: "",
    color: null
  }

  function applyInitialSettings(partial?: Partial<ClipstashSettings>) {
    if (partial) {
      storageData[SETTINGS_STORAGE_KEY] = {
        ...DEFAULT_SETTINGS,
        ...partial
      }
    } else {
      delete storageData[SETTINGS_STORAGE_KEY]
    }
  }

  applyInitialSettings(initialSettings)

  const mockChrome = {
    storage: {
      local: {
        get: async (keys?: string | string[] | null) => {
          if (typeof keys === "string") {
            return keys in storageData ? { [keys]: storageData[keys] } : {}
          }
          if (Array.isArray(keys)) {
            const out: Record<string, unknown> = {}
            for (const key of keys) {
              if (key in storageData) {
                out[key] = storageData[key]
              }
            }
            return out
          }
          return { ...storageData }
        },
        set: async (items: Record<string, unknown>) => {
          const changes: Record<
            string,
            { oldValue?: unknown; newValue?: unknown }
          > = {}
          for (const [key, value] of Object.entries(items)) {
            changes[key] = {
              oldValue: storageData[key],
              newValue: value
            }
            storageData[key] = value
          }
          for (const listener of listeners) {
            listener(changes, "local")
          }
        }
      },
      onChanged: {
        addListener: (listener: StorageChangeListener) => {
          listeners.add(listener)
        },
        removeListener: (listener: StorageChangeListener) => {
          listeners.delete(listener)
        }
      }
    },
    runtime: {
      lastError: undefined as { message?: string } | undefined,
      sendMessage: (
        message: unknown,
        callback?: (response?: unknown) => void
      ) => {
        sentMessages.push(message)
        callback?.(undefined)
      },
      getURL: (path: string) => `chrome-extension://test-extension-id/${path}`
    },
    action: {
      setBadgeText: ({ text }: { text?: string }) => {
        badgeState.text = text ?? ""
      },
      setBadgeBackgroundColor: ({ color }: { color: string }) => {
        badgeState.color = color
      }
    },
    tabs: {
      create: async (createProperties: { url?: string }) => {
        createdTabs.push(createProperties)
        return { id: createdTabs.length, ...createProperties }
      }
    }
  }

  ;(globalThis as unknown as { chrome: unknown }).chrome = mockChrome

  return {
    storageData,
    sentMessages,
    badgeState,
    createdTabs,
    reset: (nextSettings?: Partial<ClipstashSettings>) => {
      for (const key of Object.keys(storageData)) {
        delete storageData[key]
      }
      sentMessages.length = 0
      createdTabs.length = 0
      badgeState.text = ""
      badgeState.color = null
      applyInitialSettings(nextSettings)
    }
  }
}

export function uninstallMockChrome(): void {
  delete (globalThis as unknown as { chrome?: unknown }).chrome
}
