import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { chromium, expect, test } from "@playwright/test"

const extensionPath = path.resolve(__dirname, "../build/chrome-mv3-prod")
const profileRoot = path.resolve(__dirname, "../.playwright-profile")

function startTestServer(): Promise<{
  server: http.Server
  url: string
}> {
  const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Clipstash E2E Fixture</title></head>
  <body>
    <textarea id="code-area">  const answer = 42;
</textarea>
    <input id="text-input" type="text" value="input-field-value" />
    <input id="pw-input" type="password" value="top-secret-password" />
    <button id="copy-btn" type="button">Copy via API</button>
    <script>
      document.getElementById("copy-btn").addEventListener("click", () => {
        navigator.clipboard.writeText("  written via button\\n")
      })
    </script>
  </body>
</html>`

  return new Promise((resolve) => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
      res.end(html)
    })
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      const port = typeof address === "object" && address ? address.port : 0
      resolve({ server, url: `http://127.0.0.1:${port}/` })
    })
  })
}

test("Clipstash E2E smoke test", async () => {
  fs.mkdirSync(profileRoot, { recursive: true })
  const userDataDir = fs.mkdtempSync(path.join(profileRoot, "run-"))
  const { server, url: testPageUrl } = await startTestServer()

  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      "--no-sandbox"
    ]
  })

  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])

    let [serviceWorker] = context.serviceWorkers()
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent("serviceworker", {
        timeout: 15000
      })
    }

    const extensionId = new URL(serviceWorker.url()).hostname
    const popupUrl = `chrome-extension://${extensionId}/popup.html`
    const optionsUrl = `chrome-extension://${extensionId}/options.html`

    // Open popup first and keep it open to verify live updates
    const popup = await context.newPage()
    await popup.goto(popupUrl, { waitUntil: "domcontentloaded" })
    await expect(popup.getByText("Nothing to show yet")).toBeVisible({
      timeout: 15000
    })

    const page = await context.newPage()
    await page.goto(testPageUrl, { waitUntil: "load" })

    // 1. Copy from <textarea>
    await page.evaluate(() => {
      const area = document.getElementById("code-area") as HTMLTextAreaElement
      area.focus()
      area.setSelectionRange(0, area.value.length)
      document.execCommand("copy")
    })
    await expect(popup.getByText("const answer = 42;")).toBeVisible({
      timeout: 15000
    })

    // 2. Copy from <input type="text">
    await page.evaluate(() => {
      const input = document.getElementById("text-input") as HTMLInputElement
      input.focus()
      input.setSelectionRange(0, input.value.length)
      document.execCommand("copy")
    })
    await expect(popup.getByText("input-field-value")).toBeVisible({
      timeout: 15000
    })

    // 3. Copy via navigator.clipboard.writeText button
    await page.getByRole("button", { name: "Copy via API" }).click()
    await expect(popup.getByText("written via button")).toBeVisible({
      timeout: 15000
    })

    // 4. Password field must be skipped
    await page.evaluate(() => {
      const pw = document.getElementById("pw-input") as HTMLInputElement
      pw.focus()
      pw.setSelectionRange(0, pw.value.length)
      document.execCommand("copy")
    })
    await page.waitForTimeout(300)
    await expect(popup.getByText("top-secret-password")).toHaveCount(0)

    // 5. Search filter
    const searchInput = popup.getByPlaceholder("Search clipboard history")
    await searchInput.fill("answer")
    await expect(popup.getByText("const answer = 42;")).toBeVisible()
    await expect(popup.getByText("input-field-value")).toHaveCount(0)
    await searchInput.fill("")

    // 6. Copy button in popup
    await popup.getByRole("button", { name: "Copy" }).first().click()
    await expect(popup.getByText("Copied to clipboard")).toBeVisible({
      timeout: 10000
    })

    // 7. Pin item
    await popup.getByRole("button", { name: "Pin" }).first().click()
    await expect(popup.getByRole("heading", { name: "Pinned" })).toBeVisible({
      timeout: 10000
    })
    await expect(
      popup.getByRole("button", { name: "Unpin" }).first()
    ).toBeVisible()

    // 8. Pause toggle prevents new captures until resumed
    await popup.getByRole("button", { name: "Pause" }).click()
    await expect(popup.getByText(/Capture is paused/)).toBeVisible({
      timeout: 10000
    })

    await page.evaluate(() => {
      navigator.clipboard.writeText("ignored-while-paused")
    })
    await page.waitForTimeout(300)
    await expect(popup.getByText("ignored-while-paused")).toHaveCount(0)

    await popup.getByRole("button", { name: "Resume" }).first().click()
    await expect(popup.getByText(/Capture is paused/)).toHaveCount(0)

    // 9. Delete all items
    while ((await popup.getByRole("button", { name: "Delete" }).count()) > 0) {
      await popup.getByRole("button", { name: "Delete" }).first().click()
      await popup.waitForTimeout(100)
    }
    await expect(popup.getByText("Nothing to show yet")).toBeVisible({
      timeout: 15000
    })

    // 10. Options page loads cleanly
    const optionsPage = await context.newPage()
    await optionsPage.goto(optionsUrl, { waitUntil: "domcontentloaded" })
    await expect(
      optionsPage.getByRole("heading", { name: "Clipstash Settings" })
    ).toBeVisible({ timeout: 15000 })
    await expect(optionsPage.locator("#history-limit")).toBeVisible()
    await expect(optionsPage.locator("#excluded-sites")).toBeVisible()
    await expect(
      optionsPage.getByRole("button", { name: "Save settings" })
    ).toBeVisible()
  } finally {
    await context.close()
    await new Promise<void>((resolve) => server.close(() => resolve()))
    try {
      fs.rmSync(userDataDir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200
      })
    } catch {
      // Ignore transient Windows handle cleanup in temp profile dir.
    }
  }
})
