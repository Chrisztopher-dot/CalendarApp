import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const RECORD_DEMO = process.env.LOOM_RECORD_DEMO === '1';
const DEMO_ASSETS_DIR = path.resolve('docs/assets');

function formatLocalIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysLocal(base, days) {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return next;
}

async function captureDemoShot(page, filename) {
  if (!RECORD_DEMO) return;
  fs.mkdirSync(DEMO_ASSETS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(DEMO_ASSETS_DIR, filename), animations: 'disabled' });
}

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

test('critical Demo Mode flow: Quick Capture, Calendar DnD + Undo, and Loom Assistant HITL', async ({ page }) => {
  const now = new Date();
  const tomorrowStr = formatLocalIso(addDaysLocal(now, 1));
  const targetStr = formatLocalIso(addDaysLocal(now, 2));

  await page.goto('/');
  await page.getByRole('button', { name: /demo/i }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // 1. Quick Capture (Ctrl+J): Swedish relative date + time range + #Health tag
  await page.keyboard.press('Control+j');
  const qcDialog = page.getByRole('dialog');
  await expect(qcDialog).toBeVisible();
  await qcDialog.locator('input[type="text"]').fill('Lunch med Alex imorgon 12:30-13:30 #Health');
  await expect(qcDialog.getByText(tomorrowStr)).toBeVisible();
  await expect(qcDialog.getByText(/12:30–13:30/)).toBeVisible();
  await captureDemoShot(page, 'demo-1-quick-capture.png');
  await qcDialog.locator('button[type="submit"]').click();
  await expect(qcDialog).toBeHidden();

  // 2. Navigate to Calendar with chord (G then C), verify Energy Budget & drag-and-drop + Undo
  await page.keyboard.press('g');
  await page.keyboard.press('c');
  await expect(page.getByRole('heading', { level: 1, name: /Kalender|Calendar/i })).toBeVisible();
  await expect(page.getByText(/Energibudget|Energy Budget/i).first()).toBeVisible();

  const tomorrowCell = page.locator(`[data-date="${tomorrowStr}"]`);
  const targetCell = page.locator(`[data-date="${targetStr}"]`);
  const eventChip = tomorrowCell.getByText('Lunch med Alex');
  await expect(eventChip).toBeVisible();

  await eventChip.dragTo(targetCell);
  await expect(targetCell.getByText('Lunch med Alex')).toBeVisible();

  // Undo toast appears; verify Ctrl+Z moves the event back
  const undoToast = page.getByText(/Lunch med Alex/).last();
  await expect(undoToast).toBeVisible();
  await captureDemoShot(page, 'demo-2-calendar-energy.png');

  await page.keyboard.press('Control+z');
  await expect(tomorrowCell.getByText('Lunch med Alex')).toBeVisible();

  // 3. Open Loom Assistant with chord (G then A), toggle scope, verify ~tok updates & HITL Action Card
  await page.keyboard.press('g');
  await page.keyboard.press('a');

  // Scope assertions to the visible desktop Inspector aside (mobile sheet is hidden via lg:hidden)
  const inspectorAside = page.locator('aside[aria-label]').last();
  const tokenBadge = inspectorAside.getByText(/^~\d+\s*tok$/);
  await expect(tokenBadge).toBeVisible();
  const initialTokensText = await tokenBadge.innerText();
  const initialTokens = Number(initialTokensText.replace(/[^\d]/g, ''));

  // Toggle an unchecked scope checkbox (Mood / Goals / Journal) to increase context tokens
  const scopeCheckboxes = inspectorAside.locator('input[type="checkbox"]');
  const checkboxCount = await scopeCheckboxes.count();
  let toggledAny = false;
  for (let i = 0; i < checkboxCount; i += 1) {
    const cb = scopeCheckboxes.nth(i);
    if (!(await cb.isChecked())) {
      await cb.check();
      toggledAny = true;
      break;
    }
  }
  expect(toggledAny).toBe(true);
  await expect(async () => {
    const nextText = await tokenBadge.innerText();
    const nextTokens = Number(nextText.replace(/[^\d]/g, ''));
    expect(nextTokens).toBeGreaterThan(initialTokens);
  }).toPass({ timeout: 5000 });

  // Send a prompt via the assistant composer and verify HITL Confirm / Dismiss buttons render
  const assistantInput = inspectorAside.locator('input[type="text"]');
  await assistantInput.fill('Plan my day');
  await assistantInput.press('Enter');

  await expect(inspectorAside.getByRole('button', { name: /Bekräfta|Confirm \/ Apply/i }).first()).toBeVisible();
  await expect(inspectorAside.getByRole('button', { name: /Avfärda|Dismiss/i }).first()).toBeVisible();
  await captureDemoShot(page, 'demo-3-assistant-hitl.png');
});
