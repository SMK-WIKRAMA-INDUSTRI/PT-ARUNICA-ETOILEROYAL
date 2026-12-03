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

test('the menu opens tasting notes with ingredients from the flipbook', async ({ page }) => {
  await page.locator('#menu').scrollIntoViewIfNeeded();
  const tomahawkPage = page.locator('.book-page').filter({ hasText: 'Royal Tomahawk Steak' }).first();
  await expect(tomahawkPage).toBeVisible();
  await tomahawkPage.getByRole('button', { name: 'Tasting notes' }).click();

  const modal = page.locator('.dish-editorial-modal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('#dish-title')).toHaveText('Royal Tomahawk Steak');
  await expect(modal.locator('.ingredients li').first()).toBeVisible();
  await expect(modal.getByRole('button', { name: 'Book with this dish' })).toBeVisible();
  await page.keyboard.press('Escape');

  expect(pageErrorsByPage.get(page)).toEqual([]);
  expect(consoleErrorsByPage.get(page)).toEqual([]);
});

test('steps through the menu with the flipbook pagination controls', async ({ page }) => {
  await page.locator('#menu').scrollIntoViewIfNeeded();
  const plate = page.locator('.book-page .book-image img').first();
  await expect(plate).toBeVisible();
  await expect.poll(() => plate.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  const first = await page.locator('.book-page .book-title').first().textContent();
  await page.getByRole('button', { name: /Next/i }).first().click();
  await expect(page.locator('.flipbook-progress')).toContainText('02');
  await expect(page.locator('.book-page .book-title').first()).not.toHaveText(first);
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

test('allows a mobile swipe to change the flipbook spread', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'Mobile viewport coverage only');
  const spread = page.locator('.flipbook-spread');
  await spread.scrollIntoViewIfNeeded();
  const box = await spread.boundingBox();
  await spread.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: box.x + box.width * 0.8 });
  await spread.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', clientX: box.x + box.width * 0.2 });
  await expect(page.locator('.flipbook-progress')).toContainText('02');
  await expect(page.locator('.book-page .book-image img').first()).toBeVisible();
});

test('validates reservation fields before preparing an email', async ({ page }) => {
  await page.locator('#reservations').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Prepare reservation email' }).click();
  await expect(page.getByRole('alert')).toContainText('Please add your name, email, phone number and a date.');
  await expect(page.locator('.schedule-card').filter({ hasText: 'Long lunch' })).toBeVisible();
  await expect(page.locator('.seat-chip', { hasText: 'Grill-side' })).toBeVisible();
});
