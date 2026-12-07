import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

test.beforeEach(async ({ page }) => {
  await page.goto('/#/vydaje')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('výchozí stav: všechny výdaje ponechány, nulová změna', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Česká motorová pila' })).toBeVisible()
  await expect(page.getByTestId('kpi-annual')).toHaveText('0 Kč')
  await expect(page.getByTestId('kpi-first-year')).toHaveText('0 Kč')
  await expect(page.getByTestId('completeness')).toContainText('nulová změna')
  await expect(page.locator('[data-testid^=card-]')).toHaveCount(27)
})

test('demonstrační scénář a okamžitý přepočet po změně předpokladu', async ({ page }) => {
  await page.getByTestId('load-demo').click()
  await expect(page.getByTestId('kpi-annual')).toHaveText('+122 mil. Kč')
  await expect(page.getByTestId('kpi-property')).toHaveText('+20,0 mil. Kč')
  await expect(page.getByTestId('completeness')).toContainText('Vyčíslená část')
  // Přepnutí scénáře
  await page.getByRole('radio', { name: 'Vysoký' }).click()
  await expect(page.getByTestId('kpi-annual')).not.toHaveText('+122 mil. Kč')
  await page.getByRole('radio', { name: 'Střední' }).click()
  // Změna předpokladu u NSA
  await page.getByRole('button', { name: 'Rozbalit detail: Národní sportovní agentura' }).click()
  const payroll = page.getByLabel('Platy, Střední scénář').first()
  await payroll.fill('0')
  await payroll.press('Enter')
  await expect(page.getByTestId('kpi-annual')).toHaveText('+102 mil. Kč')
})

test('DESÚ: pouhý převod = 0 Kč, úspora jen při explicitní změně', async ({ page }) => {
  const card = page.getByTestId('desu-card')
  await expect(card).toContainText('74 593 317 Kč')
  await expect(card.getByTestId('desu-result')).toContainText('= 0 Kč')
  await card.getByTestId('desu-slider').fill('10')
  await expect(card).toContainText('7,5 mil. Kč')
})

test('zrušení úřadu a jeho programu nezapočítá stejné výdaje dvakrát', async ({ page }) => {
  await page.getByRole('button', { name: 'Rozbalit detail: Ministerstvo kultury' }).click()
  const card = page.getByTestId('card-334')
  await card.getByRole('radio', { name: 'Zrušit' }).click()
  await card.getByLabel('Provozní výdaje, Střední scénář').fill('500')
  await card.getByLabel('Provozní výdaje, Střední scénář').press('Enter')
  const prog = card.getByTestId('programme-Z3408')
  await prog.getByRole('radio', { name: 'Ukončit program' }).click()
  await prog.getByRole('button', { name: '100 % čerpání 2025' }).click()
  await expect(page.getByTestId('warnings')).toContainText('nelze doložit, že se nepřekrývají')
})

test('stavební archiv: vyhledání, chybějící podklad, doplnění', async ({ page }) => {
  await page.goto('/#/archiv')
  await expect(page.getByTestId('archive-status')).toContainText('Neúplné')
  await page.getByTestId('archive-search').fill('Kde je vyjádření k elektřině?')
  await page.getByRole('button', { name: 'Hledat' }).click()
  await expect(page.getByTestId('archive-results').locator('mark').first()).toBeVisible()
  await page.getByTestId('archive-search').fill('dělení pozemku')
  await page.getByRole('button', { name: 'Hledat' }).click()
  await page.getByTestId('archive-results').getByRole('button').first().click()
  await expect(page.getByTestId('doc-viewer')).toContainText('Rozhodnutí o dělení pozemku')
  await expect(page.locator('[data-rule=C5]')).toHaveAttribute('data-status', 'chybi')
  await page.getByTestId('add-missing').click()
  await expect(page.locator('[data-rule=C5]')).toHaveAttribute('data-status', 'splneno')
  await expect(page.getByTestId('archive-status')).toContainText('úplné')
  await page.getByTestId('archive-search').fill('rezervovaný příkon')
  await page.getByRole('button', { name: 'Hledat' }).click()
  await expect(page.getByTestId('archive-results')).toContainText('distribuční sítě elektřiny')
})

test('prodej budovy zvýší jednorázový výnos, ne roční úsporu', async ({ page }) => {
  await page.goto('/#/nemovitosti')
  await page.getByLabel('Zařadit do prodeje SYN-BUD-01').check()
  await expect(page.getByTestId('kpi-property')).toHaveText('+20,0 mil. Kč')
  await expect(page.getByTestId('kpi-annual')).toHaveText('0 Kč')
  await expect(page.getByTestId('kpi-first-year')).toHaveText('+20,0 mil. Kč')
})

test('automatizace bez změny výdajů nemá rozpočtovou úsporu', async ({ page }) => {
  await page.goto('/#/automatizace')
  await expect(page.getByText('Bez změny výdajů = 0 Kč')).toBeVisible()
  await page.getByTestId('automation-include').check()
  await expect(page.getByTestId('kpi-annual')).toHaveText('−10,0 mil. Kč')
})

test('export CSV a JSON a import JSON zpět', async ({ page }) => {
  await page.getByTestId('load-demo').click()
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()])
  expect(csv.suggestedFilename()).toMatch(/\.csv$/)
  const [json] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'JSON' }).click()])
  const path = await json.path()
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Výchozí' }).click()
  await expect(page.getByTestId('kpi-annual')).toHaveText('0 Kč')
  await page.getByLabel('Soubor scénáře JSON').setInputFiles(path!)
  await expect(page.getByTestId('kpi-annual')).toHaveText('+122 mil. Kč')
})

test('poškozený import je odmítnut', async ({ page }) => {
  await page.getByLabel('Soubor scénáře JSON').setInputFiles({ name: 'zly.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":"x"}') })
  await expect(page.getByText('Import odmítnut')).toBeVisible()
  await expect(page.getByTestId('kpi-annual')).toHaveText('0 Kč')
})

test('prezentační režim a klávesová navigace', async ({ page }) => {
  await expect(page.getByTestId('kpi-annual')).toBeVisible()
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('4')
  await expect(page).toHaveURL(/#\/archiv/)
  await page.keyboard.press('p')
  await expect(page.locator('html')).toHaveClass(/presentation/)
  await expect(page.getByRole('button', { name: 'CSV' })).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('html')).not.toHaveClass(/presentation/)
})

test('offline záloha: jediný soubor funguje bez internetu', async ({ browser }) => {
  const file = join(process.cwd(), 'offline', 'ceska-motorova-pila.html')
  test.skip(!existsSync(file), 'Chybí offline soubor; spusťte npm run build:offline')
  const ctx = await browser.newContext()
  const requests: string[] = []
  await ctx.route('**/*', (route) => {
    const u = route.request().url()
    if (u.startsWith('file:')) return route.continue()
    requests.push(u)
    return route.abort()
  })
  await ctx.setOffline(true)
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`file://${file}#/vydaje`)
  await expect(page.getByTestId('kpi-annual')).toHaveText('0 Kč')
  await page.getByTestId('load-demo').click()
  await expect(page.getByTestId('kpi-annual')).toHaveText('+122 mil. Kč')
  await page.goto(`file://${file}#/archiv`)
  await page.getByTestId('archive-search').fill('výška hřebene')
  await page.getByRole('button', { name: 'Hledat' }).click()
  await expect(page.getByTestId('archive-results').locator('mark').first()).toBeVisible()
  expect(requests).toEqual([])
  expect(errors).toEqual([])
  await ctx.close()
})
