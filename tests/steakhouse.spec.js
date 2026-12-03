import { expect, test } from '@playwright/test';

const imageFixture = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#9d2b42"/><circle cx="320" cy="210" r="120" fill="#f3ad50"/></svg>`;
const pageErrorsByPage = new WeakMap();
const consoleErrorsByPage = new WeakMap();

// The UI ships in Indonesian + Rupiah by default. Switch to English + US Dollar
// so the interaction assertions stay in one predictable locale.
async function useEnglishDollars(page) {
  // Labels are localised too, so match the language name rather than "Language:".
  let openedMobileNav = false;
  let languageButton = page.getByRole('button', { name: /English/ });
  if (!(await languageButton.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    openedMobileNav = true;
    languageButton = page.getByRole('button', { name: /English/ });
  }
  await languageButton.click();
  await page.getByRole('button', { name: /US Dollar/ }).click();
  // The mobile sheet otherwise stays open and covers the menu controls.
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
    // The demo Supabase project does not necessarily have the optional content
    // tables seeded yet; the app falls back to its built-in catalogue.
    const location = message.location();
    if (/Failed to load resource.*404/.test(message.text())
      && /\/rest\/v1\/(restaurant_profile|categories|products)/.test(location?.url || '')) return;
    consoleErrors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('https://images.unsplash.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: imageFixture
  }));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await useEnglishDollars(page);
});

test('the menu shows one dish at a time with its ingredients', async ({ page }) => {
  await page.locator('#menu').scrollIntoViewIfNeeded();
  const index = page.locator('.menu-index');
  await index.getByRole('button', { name: /Royal Tomahawk Steak/ }).click();
  await expect(index.getByRole('button', { name: /Royal Tomahawk Steak/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.menu-detail-title')).toHaveText('Royal Tomahawk Steak');
  await expect(page.locator('.menu-detail .ingredients li').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Book with this dish' })).toBeVisible();

  expect(pageErrorsByPage.get(page)).toEqual([]);
  expect(consoleErrorsByPage.get(page)).toEqual([]);
});

test('steps through the menu with the plate arrows', async ({ page }) => {
  await page.locator('#menu').scrollIntoViewIfNeeded();
  const plate = page.locator('.menu-plate.is-current img');
  await expect(plate).toBeVisible();
  await expect.poll(() => plate.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  const first = await page.locator('.menu-detail-title').textContent();
  await page.getByRole('button', { name: 'Next dish' }).click();
  await expect(page.locator('.menu-count')).toContainText('02');
  await expect(page.locator('.menu-detail-title')).not.toHaveText(first);
});

test('opens the AI sommelier and adds a recommendation to the reservation', async ({ page }) => {
  await page.getByRole('button', { name: /Ask the Sommelier/ }).click();
  await expect(page.getByRole('dialog', { name: 'ÉTOILE AI Sommelier' })).toBeVisible();
  await expect(page.locator('.recommendation-card')).toHaveCount(2);
  await page.locator('.recommendation-card').first().getByRole('button', { name: 'Add to reservation' }).click();
  await expect(page.locator('.toast')).toContainText('added to your reservation request.');
  await page.getByRole('button', { name: 'Pair a cut with a bold red' }).click();
  await expect(page.locator('.msg-assistant').last()).toContainText('Royal Tomahawk Steak');
});

test('allows a mobile swipe to change the dish', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'Mobile viewport coverage only');
  const carousel = page.locator('.menu-carousel');
  await carousel.scrollIntoViewIfNeeded();
  const box = await carousel.boundingBox();
  await carousel.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: box.x + box.width * 0.8 });
  await carousel.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', clientX: box.x + box.width * 0.2 });
  await expect(page.locator('.menu-count')).toContainText('02');
  await expect(page.locator('.menu-plate.is-current img')).toBeVisible();
});

test('validates reservation fields before preparing an email', async ({ page }) => {
  await page.locator('#reservations').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Prepare reservation email' }).click();
  await expect(page.getByRole('alert')).toContainText('Please add your name, email, phone number and a date.');
  await expect(page.locator('.schedule-card').filter({ hasText: 'Long lunch' })).toBeVisible();
  await expect(page.locator('.seat-chip', { hasText: 'Grill-side' })).toBeVisible();
});
