import { chromium } from 'playwright'

const base = 'http://localhost:4173'
const results = []
let browser

const check = async (name, fn) => {
  try { await fn(); results.push(true); console.log(`PASS  ${name}`) }
  catch (error) { results.push(false); console.log(`FAIL  ${name}: ${error.message}`) }
}
const assert = (condition, message) => { if (!condition) throw new Error(message) }

try {
  browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true })
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByText('Financial overview').waitFor()

  await check('production service worker activates', async () => {
    const active = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      return Boolean(registration.active)
    })
    assert(active, 'service worker did not activate')
  })

  await check('manifest and all icons return 200', async () => {
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    assert(href, 'manifest link missing')
    const manifestUrl = new URL(href, base).toString()
    const manifest = await (await fetch(manifestUrl)).json()
    assert(manifest.name === 'Forge Finance', 'manifest name missing')
    for (const icon of manifest.icons) {
      const response = await fetch(new URL(icon.src, base))
      assert(response.ok, `${icon.src} returned ${response.status}`)
    }
    assert(manifest.display === 'standalone', 'display mode is not standalone')
  })

  await check('app loads offline from cache', async () => {
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByText('Financial overview').waitFor({ timeout: 20000 })
    assert(await page.getByText('Total balance').count() > 0, 'dashboard content missing offline')
    await context.setOffline(false)
  })
} catch (error) {
  results.push(false)
  console.log(`FATAL ${error.message}`)
} finally {
  if (browser) await browser.close()
}

const passed = results.filter(Boolean).length
console.log(`\n${passed}/${results.length} PWA checks passed`)
if (passed !== results.length) process.exitCode = 1
