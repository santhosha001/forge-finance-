import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const base = 'http://localhost:5173'
const results = []
const errors = []
let browser

const check = async (name, fn) => {
  try { await fn(); results.push(true); console.log(`PASS  ${name}`) }
  catch (error) { results.push(false); console.log(`FAIL  ${name}: ${error.message}`) }
}
const assert = (condition, message) => { if (!condition) throw new Error(message) }

try {
  browser = await chromium.launch({
    ...(process.platform === 'win32' ? { executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' } : {}),
    headless: true,
  })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByText('Awaiting from clients', { exact: true }).waitFor()

  await check('mobile bottom navigation is visible', async () => {
    const nav = page.getByRole('navigation', { name: 'Mobile navigation' })
    assert(await nav.isVisible(), 'bottom nav not visible')
    for (const label of ['Home', 'Bills', 'Reports', 'More']) assert(await nav.getByText(label, { exact: true }).count() > 0, `missing ${label}`)
  })

  await check('mobile bottom navigation switches pages', async () => {
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Bills' }).click()
    await page.getByRole('heading', { name: 'Client bills', exact: true }).waitFor()
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Reports' }).click()
    await page.getByRole('heading', { name: 'Reports', exact: true }).waitFor()
  })

  await check('floating add button opens transaction form', async () => {
    await page.getByRole('button', { name: 'Add entry' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Entry name').waitFor()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    assert(!(await page.getByRole('dialog').count()), 'dialog did not close')
  })

  await check('More opens the full navigation drawer', async () => {
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'More' }).click()
    const drawer = page.locator('aside').filter({ hasText: 'Budgets' }).last()
    await drawer.waitFor()
    await page.getByRole('button', { name: 'Budgets', exact: true }).last().click()
    await page.getByRole('heading', { name: 'Budgets' }).waitFor()
  })

  await check('PWA manifest and icons are linked', async () => {
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    assert(href, 'manifest link missing')
    const icon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
    assert(icon?.includes('apple-touch-icon'), 'apple touch icon missing')
    const theme = await page.locator('meta[name="theme-color"]').getAttribute('content')
    assert(theme === '#f7f4ee', 'theme color missing')
  })

  await check('no mobile runtime console errors', async () => {
    const relevant = errors.filter((e) => !/favicon|DevTools/i.test(e))
    assert(relevant.length === 0, relevant.slice(0, 2).join(' | '))
  })

  const screenshot = join(tmpdir(), 'forge-mobile-preview.png')
  await page.screenshot({ path: screenshot, fullPage: false })
  console.log(`Screenshot saved: ${screenshot}`)
} catch (error) {
  results.push(false)
  console.log(`FATAL ${error.message}`)
} finally {
  if (browser) await browser.close()
}

const passed = results.filter(Boolean).length
console.log(`\n${passed}/${results.length} mobile checks passed`)
if (passed !== results.length) process.exitCode = 1
