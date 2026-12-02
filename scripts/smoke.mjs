import { chromium } from 'playwright'

const base = 'http://localhost:5173'
const results = []
const consoleErrors = []
let browser

const check = async (name, fn) => {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name}`)
  } catch (error) {
    results.push({ name, ok: false, error: error.message })
    console.log(`FAIL  ${name}: ${error.message}`)
  }
}

const assert = (condition, message) => { if (!condition) throw new Error(message) }

try {
  browser = await chromium.launch({
    ...(process.platform === 'win32' ? { executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' } : {}),
    headless: true,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => consoleErrors.push(e.message))

  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByText('Cash on hand', { exact: true }).first().waitFor()

  await check('dashboard renders summary cards and charts', async () => {
    assert(await page.getByText('Cash on hand', { exact: true }).count() > 0, 'missing total balance')
    assert(await page.locator('svg.recharts-surface').count() >= 1, 'missing charts')
    assert(await page.getByText('Demo workspace.').count() > 0, 'missing demo banner')
  })

  let incomeBefore
  await check('date filter changes dashboard totals', async () => {
    const cards = page.locator('div').filter({ hasText: /^Received in range/ })
    incomeBefore = await page.getByText('Received in range').locator('..').innerText()
    await page.locator('select').first().selectOption('lastMonth')
    const incomeAfter = await page.getByText('Received in range').locator('..').innerText()
    assert(incomeBefore !== incomeAfter, `totals unchanged: ${incomeBefore}`)
    await page.locator('select').first().selectOption('month')
    void cards
  })

  await check('quick add creates a transaction and survives reload', async () => {
    await page.getByRole('button', { name: 'Add entry' }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Entry name').fill('Smoke Test Entry')
    await dialog.getByLabel('Amount').fill('1234')
    await dialog.getByLabel('Category').selectOption({ index: 1 })
    await dialog.getByRole('button', { name: 'Add entry' }).click()
    await page.getByText('Transaction added').waitFor()
    assert(await page.getByText('Smoke Test Entry').count() > 0, 'new row not visible')
    await page.reload({ waitUntil: 'networkidle' })
    await page.getByText('Cash on hand', { exact: true }).first().waitFor()
    assert(await page.getByText('Smoke Test Entry').count() > 0, 'new row not persisted')
  })

  await check('client bill creation and full payment recording work', async () => {
    await page.getByRole('navigation').getByRole('button', { name: 'Client bills', exact: true }).first().click()
    await page.getByRole('button', { name: 'Add bill' }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Bill / payment name').fill('Smoke Client Invoice')
    await dialog.getByLabel('Amount').fill('2345')
    await dialog.getByLabel('Category').selectOption({ index: 1 })
    await dialog.getByLabel('Client').fill('Smoke Client Studio')
    await dialog.getByRole('button', { name: 'Add entry' }).click()
    await page.getByText('Smoke Client Invoice').waitFor()
    const row = page.getByRole('row').filter({ hasText: 'Smoke Client Invoice' })
    await row.getByRole('button', { name: 'Record payment' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
    await page.getByText('Recently received').waitFor()
    assert(await page.getByText('Smoke Client Invoice').count() === 1, 'bill was not moved to received')
    assert(await page.getByText('Smoke Client Studio').count() > 0, 'client name missing from bill')
  })

  await check('transaction search, edit and delete work', async () => {
    await page.getByRole('navigation').getByRole('button', { name: 'All entries', exact: true }).first().click()
    await page.getByPlaceholder('Name, merchant, notes').fill('Smoke Test Entry')
    const row = page.getByRole('row').filter({ hasText: 'Smoke Test Entry' })
    await row.waitFor()
    assert(await row.count() === 1, 'search returned unexpected rows')
    await row.getByRole('button', { name: 'Edit entry' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Amount').fill('4321')
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await page.getByText('Transaction updated').first().waitFor()
    assert((await row.innerText()).includes('4,321'), 'edited amount not shown')
    await row.getByRole('button', { name: 'Delete entry' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
    await page.getByText('Transaction deleted').waitFor()
    assert(await page.getByText('Smoke Test Entry').count() === 0, 'deleted row still visible')
  })

  await check('category create, edit and delete work', async () => {
    await page.getByRole('button', { name: 'Categories', exact: true }).click()
    await page.getByRole('button', { name: 'New category' }).click()
    let dialog = page.getByRole('dialog')
    await dialog.getByLabel('Name').fill('Smoke Category')
    await dialog.getByRole('button', { name: 'Create category' }).click()
    await page.getByText('Category created').waitFor()
    assert(await page.getByText('Smoke Category').count() > 0, 'category missing')
    await page.getByRole('button', { name: 'Edit Smoke Category' }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByLabel('Name').fill('Smoke Category Edited')
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await page.getByText('Category updated').waitFor()
    assert(await page.getByText('Smoke Category Edited').count() > 0, 'edited category missing')
    await page.getByRole('button', { name: 'Delete Smoke Category Edited' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
    await page.getByText('Category deleted').waitFor()
    assert(await page.getByText('Smoke Category Edited').count() === 0, 'deleted category still visible')
  })

  await check('account create and transfer work', async () => {
    await page.getByRole('button', { name: 'Accounts', exact: true }).click()
    await page.getByRole('button', { name: 'New account' }).click()
    let dialog = page.getByRole('dialog')
    await dialog.getByLabel('Account name').fill('Smoke Transfer Account')
    await dialog.getByLabel('Opening balance').fill('1000')
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await page.getByText('Account created').waitFor()
    assert(await page.getByText('Smoke Transfer Account').count() > 0, 'account missing')
    await page.getByRole('button', { name: 'Transfer', exact: true }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByLabel('From').selectOption({ label: 'Personal Bank' })
    await dialog.getByLabel('To').selectOption({ label: 'Smoke Transfer Account' })
    await dialog.getByLabel('Amount').fill('500')
    await dialog.getByRole('button', { name: 'Record transfer' }).click()
    await page.getByText('Transfer recorded').waitFor()
    assert((await page.getByText('1,500').count()) > 0, 'destination balance not updated')
  })

  await check('budget creation works', async () => {
    await page.getByRole('button', { name: 'Budgets', exact: true }).click()
    await page.getByRole('button', { name: 'New budget' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Budget name').fill('Smoke Budget')
    await dialog.getByLabel('Monthly amount').fill('10000')
    await dialog.getByRole('button', { name: 'Create budget' }).click()
    await page.getByText('Budget created').waitFor()
    assert(await page.getByText('Smoke Budget').count() > 0, 'budget missing')
  })

  await check('recurring rule creation and posting work', async () => {
    await page.getByRole('button', { name: 'Recurring', exact: true }).click()
    await page.getByRole('button', { name: 'New rule' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Name').fill('Smoke Recurring')
    await dialog.getByLabel('Amount').fill('250')
    await dialog.getByRole('button', { name: 'Create rule' }).click()
    await page.getByText('Recurring transaction created').waitFor()
    await page.getByRole('button', { name: 'Post Smoke Recurring now' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
    await page.getByText('Recurring entry posted').waitFor()
  })

  await check('reports render charts and export CSV', async () => {
    await page.getByRole('navigation').getByRole('button', { name: 'Reports', exact: true }).first().click()
    await page.getByText('Where it went').waitFor()
    assert(await page.locator('svg.recharts-surface').count() >= 2, 'missing report charts')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export report' }).click()
    const download = await downloadPromise
    assert(download.suggestedFilename().startsWith('forge-report-'), 'unexpected export filename')
  })

  await check('settings save currency and update dashboard', async () => {
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await page.getByLabel('Display currency').selectOption('USD')
    await page.getByRole('button', { name: 'Save settings' }).click()
    await page.getByText('Settings saved').waitFor()
    await page.getByRole('button', { name: 'Overview', exact: true }).click()
    await page.getByText('Cash on hand', { exact: true }).first().waitFor()
    assert((await page.locator('body').innerText()).includes('$'), 'USD symbol not shown')
  })

  await check('no runtime console errors', async () => {
    const relevant = consoleErrors.filter((e) => !/favicon|Download the React DevTools/i.test(e))
    assert(relevant.length === 0, relevant.slice(0, 3).join(' | '))
  })
} catch (error) {
  console.log(`FATAL ${error.message}`)
  results.push({ name: 'browser startup', ok: false, error: error.message })
} finally {
  if (browser) await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length) process.exitCode = 1
