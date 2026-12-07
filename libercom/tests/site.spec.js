// LiberCom landing page. Run: npm install && npm test
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const ROOT = path.resolve(__dirname, '..');
const CONFIG_SRC = fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(CONFIG_SRC, sandbox);
const CONFIG = sandbox.window.LIBERCOM_CONFIG;
const G = CONFIG.globalPlan;
const planUrl = plan => `${G.purchaseUrl}?destination=${plan.destination}&referral=${G.code}`;
const FREE_URL = `${CONFIG.freeData.url}?referral=${CONFIG.freeData.referral}`;

/** Serve config.js with some fields changed, to test other states. */
async function withConfig(page, patch) {
  const src = `${CONFIG_SRC}\n;(${patch.toString()})(window.LIBERCOM_CONFIG);`;
  await page.route('**/config.js', route => route.fulfill({ contentType: 'text/javascript', body: src }));
}

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}

test.describe('configuration', () => {
  test('codes, plan ids and Atli URLs live only in config.js', () => {
    for (const file of ['index.html', 'app.js', 'styles.css']) {
      const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
      expect(src, file).not.toMatch(/\bLIBERLAND(GLOBAL)?\b/);
      expect(src, file).not.toContain('/my/');
      for (const plan of G.plans) expect(src, file).not.toContain(plan.destination);
    }
  });

  test('the page offers 30 GB and 50 GB global plans and the free 1 GB', () => {
    expect(G.plans.map(p => `${p.dataGb}/${p.days}`)).toEqual(['30/365', '50/365']);
    expect(CONFIG.freeData).toMatchObject({ enabled: true, dataGb: 1 });
    expect(CONFIG.site.canonicalUrl).toBeNull();
  });
});

test.describe('page', () => {
  test('loads at /mobile/ with every asset and no errors', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await expect(page).toHaveURL(/\/mobile\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Stay connected\.\s*Wherever freedom takes\syou\./);
    await page.evaluate(() => document.fonts.ready);
    const images = await page.evaluate(() => [...document.images].map(i => ({ src: i.currentSrc, ok: i.complete && i.naturalWidth > 0 })));
    for (const img of images) {
      expect(img.ok, img.src).toBe(true);
      expect(img.src).toContain('/mobile/assets/');
    }
    expect(errors).toEqual([]);
  });

  test('/mobile without a slash redirects, and the files also work at a domain root', async ({ page }) => {
    const res = await page.goto('http://localhost:3747/mobile');
    expect(res.status()).toBe(200);
    await expect(page).toHaveURL('http://localhost:3747/mobile/');
    await page.goto('http://localhost:3747/');
    await expect(page.locator('[data-plan]')).toHaveCount(2);
    expect(await page.locator('img.brand-shield').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  });

  test('exactly two options, each with big buttons', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.option')).toHaveCount(2);
    await expect(page.locator('main a.btn')).toHaveCount(3);
    for (const box of await page.locator('main a.btn').evaluateAll(as => as.map(a => a.getBoundingClientRect().height))) {
      expect(box).toBeGreaterThanOrEqual(64);
    }
  });

  test('option 1: free 1 GB for citizens and e-residents, same email as liberland.org', async ({ page }) => {
    await page.goto('./');
    const card = page.locator('#free');
    await expect(card).toContainText('For Liberland citizens and e‑residents');
    await expect(card.getByRole('heading', { level: 2 })).toHaveText(/1\sGB\s*free, worldwide/);
    await expect(card).toContainText('the same email address you use on liberland.org');
    const cta = card.getByRole('link', { name: 'Claim 1 GB free' });
    await expect(cta).toHaveAttribute('href', FREE_URL);
    expect(FREE_URL).toBe('https://heyatli.com/my/esims?referral=LIBERLAND');
    await expect(cta).toHaveAttribute('target', '_blank');
    await expect(cta).toHaveAttribute('rel', 'noopener');
    // Nothing personal is collected on this page.
    await expect(page.locator('form, input, textarea, select')).toHaveCount(0);
  });

  test('option 2: 30 GB and 50 GB buttons open Atli checkout with the plan and code', async ({ page }) => {
    await page.goto('./');
    const card = page.locator('#global');
    await expect(card).toContainText('One eSIM for 113 countries and territories.');
    for (const plan of G.plans) {
      const btn = card.getByRole('link', { name: `Global plan: ${plan.dataGb} GB ${plan.days} days` });
      await expect(btn).toHaveAttribute('href', planUrl(plan));
      await expect(btn).toHaveAttribute('target', '_blank');
      await expect(btn).toHaveAttribute('rel', 'sponsored noopener');
    }
    expect(planUrl(G.plans[0])).toBe('https://heyatli.com/my/purchase?destination=431da2e0-d5ee-4b51-bd43-cd2db5ae44c1&referral=LIBERLANDGLOBAL');
    // No price and no discount promise on the page.
    expect(await page.locator('main').innerText()).not.toMatch(/[$€£]\s?\d|% off/i);
  });

  test('plans and codes come from config', async ({ page }) => {
    await withConfig(page, c => {
      c.globalPlan.code = 'LIBERLAND';
      c.globalPlan.plans = [{ dataGb: 15, days: 365, destination: 'abc' }];
      c.freeData.dataGb = 2;
    });
    await page.goto('./');
    await expect(page.locator('[data-plan]')).toHaveCount(1);
    await expect(page.locator('[data-plan="15"]')).toHaveAttribute('href', 'https://heyatli.com/my/purchase?destination=abc&referral=LIBERLAND');
    await expect(page.getByRole('link', { name: 'Claim 2 GB free' })).toBeVisible();
  });

  for (const [label, patch] of [
    ['switched off', c => { c.freeData.enabled = false; }],
    ['given a plain-http URL', c => { c.freeData.url = 'http://example.com/claim'; }],
    ['given no URL', c => { c.freeData.url = ''; }],
  ]) {
    test(`free 1 GB shows "Coming soon" when ${label}`, async ({ page }) => {
      await withConfig(page, patch);
      await page.goto('./');
      await expect(page.locator('#free')).toHaveAttribute('data-state', 'coming-soon');
      await expect(page.locator('[data-free-cta]')).toHaveCount(0);
      await expect(page.locator('#free').getByText('Coming soon')).toBeVisible();
    });
  }

  test('footer links and provider notice', async ({ page }) => {
    await page.goto('./');
    for (const href of ['https://liberland.org/', 'https://heyatli.com/', 'https://heyatli.com/terms', 'https://heyatli.com/privacy']) {
      await expect(page.locator(`footer a[href="${href}"]`)).toHaveAttribute('rel', 'noopener noreferrer');
    }
    await expect(page.locator('footer')).toContainText('Connectivity services and eSIM plans are provided by Atli and its network partners.');
  });

  test('no horizontal overflow, keyboard reaches every button', async ({ page }) => {
    await page.goto('./');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('Skip to the options');
    const reached = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      reached.push(await page.evaluate(() => document.activeElement.innerText.replace(/\s+/g, ' ').trim()));
    }
    expect(reached.slice(0, 3)).toEqual(['Claim 1 GB free', 'Global plan: 30 GB 365 days', 'Global plan: 50 GB 365 days'].map(t => expect.stringContaining(t.replace('Global plan: ', ''))));
  });

  test('no automatically detectable accessibility violations', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map(v => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
  });
});
