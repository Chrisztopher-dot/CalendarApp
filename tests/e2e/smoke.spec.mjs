import { test, expect } from '@playwright/test';

test('demo login, Journal navigation, and Markdown note preview', async ({ page }) => {
  await page.goto('/');

  // Enter Demo Mode
  await page.getByRole('button', { name: /demo/i }).click();
  await expect(page.getByText(/Loom/i).first()).toBeVisible();

  // Navigate to Journal (Reflektion) via the desktop left rail
  await page
    .getByLabel('Primary navigation')
    .getByRole('button', { name: /Reflektion|Journal/i })
    .click();

  // Wait for the lazy-loaded Journal view and open the New Note modal
  await expect(page.getByRole('heading', { level: 1, name: /Reflektion|Journal/i })).toBeVisible();
  const writeNoteButton = page
    .getByRole('main')
    .getByRole('button', { name: /Skriv anteckning|Write Note/i })
    .first();
  await expect(writeNoteButton).toBeVisible();
  await writeNoteButton.click();

  // Scope interactions to the NoteModal dialog (RightInspector also renders scratchpad textareas)
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('textarea').fill('- [x] Ship improvements\n\n> Looking **great**');
  await dialog.getByRole('button', { name: /Förhandsgranska|Preview/i }).click();
  await expect(dialog.getByText('Ship improvements')).toBeVisible();
  await expect(dialog.getByText('great')).toBeVisible();
});
