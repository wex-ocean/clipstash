const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

function isValidIpv4(host: string): boolean {
  const parts = host.split(".")
  if (parts.length !== 4) {
    return false
  }
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) {
      return false
    }
    const num = Number(part)
    return num >= 0 && num <= 255
  })
}

function isValidDomain(host: string): boolean {
  const labels = host.split(".")
  if (labels.length < 2) {
    return false
  }
  if (!labels.every((label) => DOMAIN_LABEL_REGEX.test(label))) {
    return false
  }
  const tld = labels[labels.length - 1]
  return !/^\d+$/.test(tld)
}

function stripHostExtras(value: string): string {
  const withoutPath = value.split(/[/?#]/, 1)[0] ?? ""
  const withoutPort = withoutPath.replace(/:\d+$/, "")
  return withoutPort.replace(/\.+$/, "")
}

export function normalizeSitePattern(raw: string): string | null {
  if (typeof raw !== "string") {
    return null
  }

  let cleaned = raw.trim().toLowerCase()
  if (!cleaned) {
    return null
  }

  cleaned = cleaned.replace(/^https?:\/\//, "")
  cleaned = stripHostExtras(cleaned)

  if (!cleaned || cleaned === "*" || cleaned === "*." || cleaned.length > 253) {
    return null
  }

  const hasWildcard = cleaned.startsWith("*.")
  const host = hasWildcard ? cleaned.slice(2) : cleaned

  if (!host || host.includes("*")) {
    return null
  }

  if (hasWildcard) {
    if (!isValidDomain(host)) {
      return null
    }
    return `*.${host}`
  }

  if (host === "localhost" || isValidIpv4(host) || isValidDomain(host)) {
    return host
  }

  return null
}

export function extractHostname(urlOrHost: string): string | null {
  if (typeof urlOrHost !== "string") {
    return null
  }

  const trimmed = urlOrHost.trim().toLowerCase()
  if (!trimmed) {
    return null
  }

  if (trimmed.includes("://")) {
    try {
      const parsed = new URL(trimmed)
      const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "")
      return hostname || null
    } catch {
      return null
    }
  }

  const host = stripHostExtras(trimmed)
  return host || null
}

export function isSiteExcluded(
  urlOrHost: string | undefined,
  patterns: readonly string[]
): boolean {
  if (!urlOrHost || patterns.length === 0) {
    return false
  }

  const hostname = extractHostname(urlOrHost)
  if (!hostname) {
    return false
  }

  for (const pattern of patterns) {
    const normalized = normalizeSitePattern(pattern)
    if (!normalized) {
      continue
    }

    const base = normalized.startsWith("*.") ? normalized.slice(2) : normalized
    if (hostname === base || hostname.endsWith(`.${base}`)) {
      return true
    }
  }

  return false
}
