import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function formatViolations(violations) {
  return violations
    .map((v) => {
      const nodes = v.nodes
        .slice(0, 5)
        .map((n) => `  - ${n.target.join(' ')} :: ${n.failureSummary?.replace(/\s+/g, ' ') || ''}`)
        .join('\n');
      return `[${v.impact}] ${v.id}: ${v.help}\n${nodes}`;
    })
    .join('\n\n');
}

async function assertNoSeriousA11yViolations(page, label) {
  // Wait for CSS animations & transitions to finish so axe evaluates settled colors
  await page.waitForTimeout(350);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming?.().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {}))
    )
  );
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );
  expect(
    serious,
    `Accessibility violations (${label}):\n${formatViolations(serious)}`
  ).toEqual([]);
}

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

test('accessibility audit: Login, Today (dark & light), and Quick Capture', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /demo/i })).toBeVisible();
  await assertNoSeriousA11yViolations(page, 'Login view');

  // Enter Demo Mode (defaults to dark theme)
  await page.getByRole('button', { name: /demo/i }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  await assertNoSeriousA11yViolations(page, 'Today view (dark)');

  // Open Quick Capture (Ctrl+J) and scan modal
  await page.keyboard.press('Control+j');
  const quickCaptureDialog = page.getByRole('dialog');
  await expect(quickCaptureDialog).toBeVisible();
  await assertNoSeriousA11yViolations(page, 'Quick Capture modal');
  await page.keyboard.press('Escape');
  await expect(quickCaptureDialog).toBeHidden();

  // Open Command Palette (Ctrl+K) and scan modal
  await page.keyboard.press('Control+k');
  const cmdPalette = page.getByRole('dialog');
  await expect(cmdPalette).toBeVisible();
  await assertNoSeriousA11yViolations(page, 'Command Palette modal');
  await page.keyboard.press('Escape');
  await expect(cmdPalette).toBeHidden();

  // Switch to light theme via the global theme toggle button
  const themeToggle = page.getByRole('button', { name: /Ljust läge|Light Mode|Mörkt läge|Dark Mode|Ljust|Light|tema|theme/i }).first();
  await expect(themeToggle).toBeVisible();
  await themeToggle.click();
  await page.waitForTimeout(250);
  await assertNoSeriousA11yViolations(page, 'Today view (light)');
});
