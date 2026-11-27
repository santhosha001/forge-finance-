import { chromium } from 'playwright'

const base = process.env.BASE_URL
if (!base) throw new Error('BASE_URL is required')
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true })
const page = await browser.newPage()
try {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 })
  await page.getByText('Financial overview').waitFor({ timeout: 30000 })
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifestUrl = new URL(manifestHref, base).toString()
  const manifestResponse = await fetch(manifestUrl)
  const manifest = await manifestResponse.json()
  const sw = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return { active: Boolean(registration.active), scope: registration.scope }
  })
  console.log(`PAGE OK: ${await page.title()}`)
  console.log(`MANIFEST ${manifestResponse.status}: ${manifest.name} / ${manifest.display}`)
  console.log(`ICONS: ${manifest.icons.map((i) => i.sizes).join(', ')}`)
  console.log(`SERVICE WORKER: ${sw.active ? 'active' : 'missing'} (${sw.scope})`)
} finally {
  await browser.close()
}
