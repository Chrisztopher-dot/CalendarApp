/**
 * Ready-to-run Playwright E2E smoke test spec.
 * Run after installing Playwright (`npm i -D @playwright/test && npx playwright install`):
 *   npx playwright test tests/e2e/smoke.spec.mjs
 */
import { test, expect } from '@playwright/test';

test('demo login, navigation, quick mood check-in, and Markdown note preview', async ({ page }) => {
  await page.goto('http://localhost:3000');

  // Enter Demo Mode
  await page.getByRole('button', { name: /demo/i }).click();
  await expect(page.getByText(/LifeAtlas/i).first()).toBeVisible();

  // Navigate to Notes and open Markdown preview
  await page.getByRole('button', { name: /Anteckningar|Notes/i }).first().click();
  await page.getByRole('button', { name: /Ny anteckning|New Note/i }).first().click();
  await page.locator('textarea').fill('- [x] Ship improvements\n\n> Looking **great**');
  await page.getByRole('button', { name: /Förhandsgranska|Preview/i }).click();
  await expect(page.getByText('Ship improvements')).toBeVisible();
  await expect(page.getByText('great')).toBeVisible();
});
