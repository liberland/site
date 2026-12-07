import { expect, test } from '@playwright/test'

test('mobilní rozhraní: KPI, karty, navigace a archiv bez vodorovného posouvání stránky', async ({ page }) => {
  await page.goto('/#/vydaje')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByTestId('kpi-annual')).toBeVisible()
  await page.getByTestId('load-demo').click()
  await expect(page.getByTestId('kpi-annual')).toHaveText('+122 mil. Kč')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  await page.getByRole('link', { name: /Stavební archiv/ }).click()
  await page.getByTestId('archive-search').fill('vlastník pozemku')
  await page.getByRole('button', { name: 'Hledat' }).click()
  await expect(page.getByTestId('archive-results').locator('mark').first()).toBeVisible()
})
