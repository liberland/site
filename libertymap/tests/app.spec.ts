import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  // Static build must not call any third-party host at runtime.
  page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname !== 'localhost') errors.push(`external request ${r.url()}`) })
  test.info().annotations.push({ type: 'errors', description: '' })
  ;(page as unknown as { _errs: string[] })._errs = errors
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { _errs: string[] })._errs).toEqual([])
})

test('serves from /libertymap/ with assets resolving under the sub-path', async ({ page }) => {
  const res = await page.goto('./')
  expect(res!.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByTestId('countdown')).toContainText('18 January 2027')
})

test('select both pilot countries from the list and switch layers', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-country="CZE"]').click()
  await expect(page).toHaveURL(/#\/CZE\/economic-freedom$/)
  await expect(page.locator('.country-name')).toContainText('Czechia')
  await expect(page.locator('[data-indicator="fm-expenditure"] [data-testid="value"]')).toHaveText(/\d/)
  await expect(page.locator('[data-indicator="fm-expenditure"]')).toContainText('2025')

  await page.locator('[data-layer="rule-of-law"]').click()
  await expect(page).toHaveURL(/#\/CZE\/rule-of-law$/)
  const rl = page.locator('[data-indicator="wgi-rl"]')
  await expect(rl).toContainText('90% confidence interval')
  await expect(rl).toContainText('2025')
  await expect(page.getByTestId('legend')).toContainText('Rule of Law')

  await page.locator('[data-country="SRB"]').click()
  await expect(page).toHaveURL(/#\/SRB\/rule-of-law$/)
  await expect(page.locator('.country-name')).toContainText('Serbia')
  await expect(page.locator('[data-indicator="wgi-cc"] [data-testid="value"]')).toHaveText(/\d/)
  await expect(page.getByTestId('reform-none')).toBeVisible()
})

test('deep link survives a refresh', async ({ page }) => {
  await page.goto('./#/SRB/personal-freedoms')
  await expect(page.locator('.country-name')).toContainText('Serbia')
  await expect(page.locator('[data-layer="personal-freedoms"]')).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await expect(page.locator('.country-name')).toContainText('Serbia')
  await expect(page.locator('[data-indicator="wgi-va"]')).toBeVisible()
})

test('no-data states: other country, empty layer, footprint register', async ({ page }) => {
  await page.goto('./#/FRA/economic-freedom')
  await expect(page.getByTestId('no-data')).toContainText('No verified data')
  await page.goto('./#/CZE/ai-blockchain')
  await expect(page.getByTestId('no-data-layer')).toContainText('No verified data')
  await expect(page.getByTestId('legend')).toContainText('No verified data')
  await page.goto('./#/CZE/liberland-footprint')
  await expect(page.getByTestId('no-data-layer')).toBeVisible()
  await expect(page.locator('.categories')).toContainText('state-recognition')
  await expect(page.locator('.categories')).toContainText('event-participation')
})

test('source links point at the exact value and the dataset', async ({ page }) => {
  await page.goto('./#/CZE/rule-of-law')
  const card = page.locator('[data-indicator="wgi-rl"]')
  await card.locator('summary').click()
  await expect(card.getByTestId('source-link')).toHaveAttribute('href', /api\.worldbank\.org\/v2\/country\/CZE\/indicator\/GOV_WGI_RL\.SC\?source=3&date=2025/)
  await page.goto('./#/CZE/economic-freedom')
  const fm = page.locator('[data-indicator="weo-debt"]')
  await fm.locator('summary').click()
  await expect(fm.getByTestId('source-link')).toHaveAttribute('href', /imf\.org\/external\/datamapper\/GGXWDG_NGDP@WEO\/CZE/)
  await expect(fm).toContainText('may be an IMF staff estimate')
})

test('reform calculator recalculates and validates input', async ({ page }) => {
  await page.goto('./#/CZE/economic-freedom')
  const card = page.getByTestId('reform-card')
  await expect(card).toContainText('§ 196(4)')
  await expect(page.getByTestId('annual-gross')).toHaveText(/55[ ,. ]?451[ ,. ]?700/)
  await expect(page.getByTestId('year1-net')).toHaveText(/^[-−].*1[ ,. ]?274[ ,. ]?150/)
  await page.locator('#in-costPerHour').fill('1000')
  await expect(page.getByTestId('annual-gross')).toHaveText(/110[ ,. ]?903[ ,. ]?400/)
  await page.locator('#in-affectedShare').fill('150')
  await expect(page.getByTestId('annual-gross')).toHaveText('—')
  await expect(page.locator('#in-affectedShare')).toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Reset to defaults' }).click()
  await expect(page.getByTestId('annual-gross')).toHaveText(/55[ ,. ]?451[ ,. ]?700/)
  await expect(card).toContainText('not a budget saving')
})

test('keyboard: layer, country on the map and calculator without a mouse', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard path is a desktop check')
  await page.goto('./')
  await page.locator('[data-layer="rule-of-law"]').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/rule-of-law/)
  const cz = page.locator('path.country[data-iso3="CZE"]')
  await cz.focus()
  await expect(cz).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/CZE\/rule-of-law/)
  await page.locator('#in-hoursSaved').focus()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('12')
  await expect(page.getByTestId('annual-gross')).toHaveText(/110[ ,. ]?903[ ,. ]?400/)
})

test('map click selects a pilot country', async ({ page }) => {
  await page.goto('./#/economic-freedom')
  await page.locator('path.country[data-iso3="SRB"]').click({ force: true })
  await expect(page).toHaveURL(/#\/SRB\/economic-freedom/)
})

test('mobile: whole flow works with the map hidden', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only')
  await page.goto('./')
  await page.getByRole('button', { name: 'Hide map' }).click()
  await expect(page.locator('svg.map')).toHaveCount(0)
  await page.locator('[data-country="CZE"]').click()
  await page.locator('[data-layer="rule-of-law"]').click()
  await expect(page.locator('[data-indicator="wgi-rl"]')).toBeVisible()
  await page.locator('#in-cases').fill('10000')
  await expect(page.getByTestId('annual-gross')).toHaveText(/9[ ,. ]?000[ ,. ]?000/)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('Czech UI is prepared and switchable', async ({ page }) => {
  await page.goto('./#/CZE/rule-of-law')
  await page.getByRole('button', { name: 'Čeština' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  await expect(page.locator('[data-layer="rule-of-law"]')).toHaveText(/Právní stát/)
  await expect(page.getByTestId('reform-card')).toContainText('Kalkulačka dopadu')
})
