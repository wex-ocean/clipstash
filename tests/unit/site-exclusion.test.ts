import { describe, expect, it } from "vitest"

import {
  extractHostname,
  isSiteExcluded,
  normalizeSitePattern
} from "../../src/shared/site-exclusion"

describe("site-exclusion", () => {
  it("normalizes domains, URLs, localhost, IPv4, and wildcard patterns while rejecting invalid entries", () => {
    expect(normalizeSitePattern("*.Bank.COM")).toBe("*.bank.com")
    expect(normalizeSitePattern("https://Mail.Google.com/u/0/#inbox")).toBe(
      "mail.google.com"
    )
    expect(normalizeSitePattern("http://localhost:3000/app")).toBe("localhost")
    expect(normalizeSitePattern("192.168.1.1:8080/login")).toBe("192.168.1.1")

    expect(normalizeSitePattern("*")).toBeNull()
    expect(normalizeSitePattern("*.")).toBeNull()
    expect(normalizeSitePattern("*.com")).toBeNull()
    expect(normalizeSitePattern("*.1.2.3.4")).toBeNull()
    expect(normalizeSitePattern("not a domain!")).toBeNull()
    expect(normalizeSitePattern("")).toBeNull()
  })

  it("extracts normalized hostnames from URLs and host strings", () => {
    expect(extractHostname("https://App.Bank.com:8443/login?a=1")).toBe(
      "app.bank.com"
    )
    expect(extractHostname("docs.google.com/document")).toBe("docs.google.com")
    expect(extractHostname("")).toBeNull()
  })

  it("matches exact domains and wildcard subdomains without false positives", () => {
    expect(isSiteExcluded("https://bank.com/login", ["*.bank.com"])).toBe(true)
    expect(
      isSiteExcluded("https://app.bank.com/transfer", ["*.bank.com"])
    ).toBe(true)
    expect(isSiteExcluded("https://sub.app.bank.com/", ["*.bank.com"])).toBe(
      true
    )

    expect(isSiteExcluded("https://notbank.com/", ["*.bank.com"])).toBe(false)
    expect(isSiteExcluded("https://bank.com.evil.org/", ["*.bank.com"])).toBe(
      false
    )

    expect(
      isSiteExcluded("https://mail.google.com/", ["mail.google.com"])
    ).toBe(true)
    expect(
      isSiteExcluded("https://docs.google.com/", ["mail.google.com"])
    ).toBe(false)
    expect(isSiteExcluded("https://google.com/", ["mail.google.com"])).toBe(
      false
    )
    expect(isSiteExcluded(undefined, ["*.bank.com"])).toBe(false)
  })
})
