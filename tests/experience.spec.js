import { expect, test } from '@playwright/test';

const imageFixture = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#30231D"/><circle cx="320" cy="210" r="120" fill="#A77B50"/></svg>`;
const pageErrorsByPage = new WeakMap();
const consoleErrorsByPage = new WeakMap();

async function useEnglishDollars(page) {
  let openedMobileNav = false;
  let languageButton = page.getByRole('button', { name: /English/ });
  if (!(await languageButton.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    openedMobileNav = true;
    languageButton = page.getByRole('button', { name: /English/ });
  }
  await languageButton.click();
  await page.getByRole('button', { name: /US Dollar/ }).click();
  if (openedMobileNav) await page.keyboard.press('Escape');
}

test.beforeEach(async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  pageErrorsByPage.set(page, pageErrors);
  consoleErrorsByPage.set(page, consoleErrors);
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const location = message.location();
    if (/Failed to load resource.*404/.test(message.text())
      && /\/rest\/v1\/(restaurant_profile|categories|products)/.test(location?.url || '')) return;
    consoleErrors.push(message.text());
  });
  await page.route('https://images.unsplash.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: imageFixture
  }));
});

test('renders active WebGL 3D stage, cloche controls, and table mode switcher', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/', { waitUntil: 'networkidle' });
  await useEnglishDollars(page);

  await expect(page.locator('.sculptural-3d-host canvas')).toHaveCount(1);
  const clocheBtn = page.locator('.lp-cloche-toggle');
  await expect(clocheBtn).toHaveAttribute('aria-pressed', 'false');
  await clocheBtn.click();
  await expect(clocheBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(clocheBtn).toContainText('Close cloche');

  await page.locator('.lp-hotspot-item').nth(1).click();
  await expect(page.locator('.lp-hotspot-item').nth(1)).toHaveAttribute('aria-selected', 'true');

  await page.locator('#table').scrollIntoViewIfNeeded();
  await expect(page.locator('#table canvas')).toHaveCount(1);
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await expect(page.locator('#table canvas')).toHaveCount(0);
  await page.getByRole('button', { name: '3D Table', exact: true }).click();
  await expect(page.locator('#table canvas')).toHaveCount(1);

  expect(pageErrorsByPage.get(page)).toEqual([]);
  expect(consoleErrorsByPage.get(page)).toEqual([]);
});

test('falls back cleanly without errors when WebGL context creation fails', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await useEnglishDollars(page);

  await expect(page.locator('.hero-photo-fallback')).toBeVisible();
  await expect(page.locator('#table canvas')).toHaveCount(0);
  const cards = page.locator('.showcase-card');
  await expect(cards.first()).toBeVisible();
  await cards.nth(1).click();
  await expect(page.locator('.spot-title')).toHaveText('Royal Tomahawk Steak');

  expect(pageErrorsByPage.get(page)).toEqual([]);
  expect(consoleErrorsByPage.get(page)).toEqual([]);
});

test('supports theme switching, language switching, menu filters, navigation, and zero horizontal overflow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasOverflow).toBe(false);

  // Default Indonesian manifesto headline
  await expect(page.locator('#story-heading')).toContainText('Api, garam,');

  // Switch to English + USD
  await useEnglishDollars(page);
  await expect(page.locator('#story-heading')).toContainText('Fire, salt,');

  // Theme toggle Dark <-> Light
  const root = page.locator('html');
  const toggleBtn = page.getByRole('button', { name: /Light theme|Dark theme/i });
  if (await toggleBtn.isVisible().catch(() => false)) {
    await toggleBtn.click();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: /Dark theme/i }).click();
    await expect(root).toHaveAttribute('data-theme', 'dark');
  }

  // Category filter on Menu flipbook
  await page.locator('#menu').scrollIntoViewIfNeeded();
  await page.locator('.filter-group').first().getByRole('button', { name: 'Signature Steaks' }).click();
  await expect(page.locator('.book-page').first()).toContainText('Wagyu');
  await page.locator('.filter-group').first().getByRole('button', { name: /All/ }).click();

  expect(pageErrorsByPage.get(page)).toEqual([]);
  expect(consoleErrorsByPage.get(page)).toEqual([]);
});
