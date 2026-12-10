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

/** Keep Atli's real panel out of tests that are not about it. */
async function stubWidget(page, body = '') {
  await page.route(CONFIG.widget.scriptUrl, route => route.fulfill({ contentType: 'text/javascript', body }));
}

const priceText = plan => `$${plan.price.toFixed(2)}`;
const dealText = plan => `$${plan.discountedPrice.toFixed(2)}`;
const planName = plan => `Global plan: ${plan.dataGb} GB ${dealText(plan)} instead of ${priceText(plan)} ${plan.days} days`;

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const where = (m.location() && m.location().url) || '';
    if (where && !where.startsWith('http://localhost')) return; // Atli's iframe has its own trackers
    errors.push(`console: ${m.text()}`);
  });
  page.on('response', r => { if (r.url().startsWith('http://localhost') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}

test.describe('configuration', () => {
  test('codes, plan ids and Atli URLs live only in config.js', () => {
    for (const file of ['index.html', 'app.js', 'styles.css']) {
      const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
      expect(src, file).not.toMatch(/\bLIBERLAND(GLOBAL)?\b/);
      expect(src, file).not.toContain('/my/');
      expect(src, file).not.toContain('/embed.js');
      expect(src, file).not.toMatch(/64\.99|99\.99/);
      for (const plan of G.plans) expect(src, file).not.toContain(plan.destination);
    }
  });

  test('the page offers 30 GB and 50 GB global plans with prices, the free 1 GB, and the panel', () => {
    expect(G.plans.map(p => `${p.dataGb}/${p.days}/${p.price}`)).toEqual(['30/365/64.99', '50/365/99.99']);
    expect(G.currency).toBe('USD');
    expect(CONFIG.widget).toMatchObject({ enabled: true, referral: 'LIBERLAND' });
    expect(CONFIG.freeData).toMatchObject({ enabled: true, dataGb: 1 });
    expect(CONFIG.site.canonicalUrl).toBeNull();
  });
});

test.describe('page', () => {
  test.beforeEach(async ({ page }) => { await stubWidget(page); });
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

  test('order: 1 global plan, 2 free data, 3 the panel, with big buttons', async ({ page }) => {
    await page.goto('./');
    const order = await page.evaluate(() => [...document.querySelectorAll('#global, #free, #plans')].map(e => e.id));
    expect(order).toEqual(['global', 'free', 'plans']);
    await expect(page.locator('#global .option-num')).toHaveText('1');
    await expect(page.locator('#free .option-num')).toHaveText('2');
    await expect(page.locator('#plans .option-num')).toHaveText('3');
    await expect(page.locator('.options a.btn')).toHaveCount(3);
    for (const box of await page.locator('.options a.btn').evaluateAll(as => as.map(a => a.getBoundingClientRect().height))) {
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

  test('option 1: 30 GB and 50 GB buttons with prices open Atli checkout with the plan and code', async ({ page }) => {
    await page.goto('./');
    const card = page.locator('#global');
    await expect(card).toContainText('One eSIM for 113 countries and territories.');
    for (const plan of G.plans) {
      const btn = card.getByRole('link', { name: planName(plan) });
      await expect(btn.locator('.plan-price')).toHaveText(dealText(plan));
      await expect(btn.locator('.plan-was')).toHaveText(`instead of ${priceText(plan)}`);
      await expect(btn).toHaveAttribute('href', planUrl(plan));
      await expect(btn).toHaveAttribute('target', '_blank');
      await expect(btn).toHaveAttribute('rel', 'sponsored noopener');
    }
    expect(planUrl(G.plans[0])).toBe('https://heyatli.com/my/purchase?destination=431da2e0-d5ee-4b51-bd43-cd2db5ae44c1&referral=LIBERLANDGLOBAL');
    await expect(card.getByText('$52.00', { exact: true })).toBeVisible();
    await expect(card.getByText('$80.00', { exact: true })).toBeVisible();
    await expect(card.locator('.price-note')).toHaveText('Liberland price: 20% off with code LIBERLANDGLOBAL, added by these buttons. Atli applies it at checkout.');
  });

  test('plans and codes come from config', async ({ page }) => {
    await withConfig(page, c => {
      c.globalPlan.code = 'LIBERLAND';
      c.globalPlan.plans = [{ dataGb: 15, days: 365, price: 54.99, destination: 'abc' }];
      c.freeData.dataGb = 2;
    });
    await page.goto('./');
    await expect(page.locator('[data-plan]')).toHaveCount(1);
    await expect(page.locator('[data-plan="15"]')).toHaveAttribute('href', 'https://heyatli.com/my/purchase?destination=abc&referral=LIBERLAND');
    await expect(page.locator('[data-plan="15"] .plan-price')).toHaveText('$54.99');
    // No discounted price: list price only, and the list-price note.
    await expect(page.locator('.plan-was')).toHaveCount(0);
    await expect(page.locator('.price-note')).toHaveText('Prices in USD, as listed by Atli. Checkout shows the final price.');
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
    await expect(page.locator('footer .footer-copy')).toHaveText(`© ${new Date().getFullYear()} LiberCom. In partnership with Atli.`);
  });

  test('side note: Starlink Wi-Fi on Liberty Island, between the options and the panel', async ({ page }) => {
    await page.goto('./');
    const note = page.locator('aside.side-note');
    await expect(note).toBeVisible();
    await expect(note).toContainText('We provide Starlink Wi‑Fi on Liberty Island for €30\u00a0a\u00a0month, with a monthly utility bill.');
    const photo = note.getByRole('img', { name: 'People on a treehouse on Liberty Island, with the Liberland flag' });
    await expect(photo).toBeVisible();
    expect(await photo.evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    const order = await page.evaluate(() =>
      ['#options', 'aside.side-note', '#plans'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    expect(order[0]).toBeLessThan(order[1]);
    expect(order[1]).toBeLessThan(order[2]);
  });

  test('Starlink note without photos stays a single line', async ({ page }) => {
    await withConfig(page, c => { c.starlink.photos = []; });
    await page.goto('./');
    await expect(page.locator('[data-starlink-photos]')).toBeHidden();
    await expect(page.locator('.side-card')).not.toHaveClass(/has-photos/);
  });

  test('Starlink price and photos come from config', async ({ page }) => {
    await withConfig(page, c => {
      c.starlink.pricePerMonth = 34.5;
      c.starlink.photos = [
        { src: 'assets/apple-touch-icon.png', alt: 'Treehouse' },
        { src: 'https://example.com/x.jpg', alt: 'remote, ignored' },
        { src: '../secret.png', alt: 'outside, ignored' },
      ];
    });
    await page.goto('./');
    const note = page.locator('aside.side-note');
    await expect(note).toContainText('€34.50');
    await expect(note.locator('img')).toHaveCount(1);
    await expect(note.getByRole('img', { name: 'Treehouse' })).toBeVisible();
    expect(await note.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  });

  test('footer shows the registered office from config', async ({ page }) => {
    await withConfig(page, c => { c.brand.registeredOffice = 'Test Office 9'; });
    await page.goto('./');
    await expect(page.locator('footer .footer-office')).toHaveText('Registered office: Test Office 9');
  });

  test('registered office is LiberCom, Liberty Island 1, 1100 Liberland', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('footer .footer-office')).toHaveText('Registered office: LiberCom, Liberty Island 1, 1100 Liberland');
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
    expect(reached.slice(0, 3)).toEqual([
      expect.stringContaining('30 GB'), expect.stringContaining('50 GB'), expect.stringContaining('Claim 1 GB free'),
    ]);
  });

  test('no automatically detectable accessibility violations', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page }).exclude('#atli-esim-widget').analyze();
    expect(results.violations.map(v => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
  });
});

test.describe('the panel (Atli plan finder)', () => {
  test('falls back to a link when the script cannot load', async ({ page }) => {
    await page.route(CONFIG.widget.scriptUrl, route => route.abort());
    await page.goto('./');
    const fallback = page.locator('[data-widget-fallback]');
    await expect(fallback).toBeVisible();
    await expect(fallback.getByRole('link', { name: 'Browse plans on heyatli.com' }))
      .toHaveAttribute('href', `https://heyatli.com/?referral=${CONFIG.widget.referral}`);
  });

  test('falls back when the script loads but never answers', async ({ page }) => {
    await withConfig(page, c => { c.widget.fallbackAfterMs = 1500; });
    await stubWidget(page, '/* loads, mounts nothing */');
    await page.goto('./');
    await page.locator('#plans').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-widget-fallback]')).toBeVisible({ timeout: 8000 });
  });

  test('can be switched off in config', async ({ page }) => {
    await withConfig(page, c => { c.widget.enabled = false; });
    let requested = false;
    await page.route(CONFIG.widget.scriptUrl, route => { requested = true; return route.abort(); });
    await page.goto('./');
    await expect(page.locator('#plans')).toHaveCount(0);
    expect(requested).toBe(false);
  });

  test('loads Atli’s real panel once, with the Liberland settings', async ({ page }) => {
    test.skip(!!process.env.OFFLINE, 'OFFLINE=1');
    const errors = watchErrors(page);
    await page.goto('./');
    await page.locator('#plans').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-widget-frame]')).toHaveAttribute('data-state', 'ready', { timeout: 30000 });
    await expect(page.locator(`script[src="${CONFIG.widget.scriptUrl}"]`)).toHaveCount(1);
    await expect(page.locator('#atli-esim-widget iframe')).toHaveCount(1);
    const src = new URL(await page.locator('#atli-esim-widget iframe').getAttribute('src'));
    expect(src.origin + src.pathname).toBe('https://embed.heyatli.com/embed/');
    expect(src.searchParams.get('referral')).toBe('LIBERLAND');
    expect(src.searchParams.get('css')).toBe('https://embed.heyatli.com/themes/liberty.css');
    await expect.poll(() => page.locator('#atli-esim-widget iframe').evaluate(f => f.getBoundingClientRect().height), { timeout: 20000 })
      .toBeGreaterThan(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.frameLocator('#atli-esim-widget iframe').getByText('LIBERLAND', { exact: true }).first()).toBeVisible({ timeout: 20000 });
    expect(errors).toEqual([]);
  });
});

test.describe('Atli, live', () => {
  test('config prices and plan ids still match heyatli.com', async ({ request }) => {
    test.skip(!!process.env.OFFLINE, 'OFFLINE=1');
    const html = await (await request.get('https://heyatli.com/esim-global-plus')).text();
    const offers = [];
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        const d = JSON.parse(m[1]);
        for (const item of [].concat(d)) if (item.offers && item.offers.offers) offers.push(...item.offers.offers);
      } catch (e) { /* not the JSON-LD we need */ }
    }
    for (const plan of G.plans) {
      const offer = offers.find(o => o.sku === plan.destination);
      expect(offer, `${plan.dataGb} GB plan id on heyatli.com`).toBeTruthy();
      expect(offer.name).toBe(`${plan.dataGb} GB · ${plan.days} days`);
      expect(Number(offer.price), `${plan.dataGb} GB price: update config.js if Atli changed it`).toBe(plan.price);
      expect(offer.priceCurrency).toBe(G.currency);
    }
  });
});
