import { test, expect } from '@playwright/test';

test('demo login, Journal navigation, and Markdown note preview', async ({ page }) => {
  await page.goto('/');

  // Enter Demo Mode
  await page.getByRole('button', { name: /demo/i }).click();
  await expect(page.getByText(/Loom/i).first()).toBeVisible();

  // Navigate to Journal (Reflektion) and open Markdown preview
  await page.getByRole('button', { name: /Reflektion|Journal/i }).first().click();
  await page.getByRole('button', { name: /Skriv anteckning|Write Note/i }).first().click();
  await page.locator('textarea').fill('- [x] Ship improvements\n\n> Looking **great**');
  await page.getByRole('button', { name: /Förhandsgranska|Preview/i }).click();
  await expect(page.getByText('Ship improvements')).toBeVisible();
  await expect(page.getByText('great')).toBeVisible();
});
