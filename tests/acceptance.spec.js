// @ts-check
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs/promises');

const APP = '/index.html';

async function waitForReady(page) {
  await expect(page.locator('#recordBtn')).toBeEnabled();
  await expect(page.frameLocator('#frameBuggy').locator('[data-testid="add-journal"]')).toBeVisible();
  await expect(page.frameLocator('#frameFixed').locator('[data-testid="add-journal"]')).toBeAttached();
}

async function recordStaleBug(page) {
  await page.goto(APP);
  await waitForReady(page);
  await page.locator('#recordBtn').click();
  const buggy = page.frameLocator('#frameBuggy');
  await buggy.locator('[data-testid="add-journal"]').click();
  await buggy.locator('[data-testid="add-pen"]').click();
  await buggy.locator('[data-testid="apply-save10"]').click();
  await buggy.locator('[data-testid="increment-pen"]').click();
  await page.locator('#recordBtn').click();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
}

test('first use: record, find the first mismatch, cut the change, undo and reload', async ({ page }) => {
  await page.goto(APP);
  await waitForReady(page);
  await page.screenshot({ path: 'test-results/evidence/first-use-desktop.png', fullPage: false });

  await page.locator('#recordBtn').click();
  await expect(page.locator('#recordBtn')).toHaveAttribute('aria-pressed', 'true');
  const buggy = page.frameLocator('#frameBuggy');
  await buggy.locator('[data-testid="add-journal"]').click();
  await buggy.locator('[data-testid="add-pen"]').click();
  await buggy.locator('[data-testid="apply-save10"]').click();
  await buggy.locator('[data-testid="increment-pen"]').click();

  await page.locator('#recordBtn').click();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('#findingText')).toContainText('Step 4');
  await expect(page.locator('#findingText')).toContainText('expected $28.80');
  await expect(page.locator('#findingText')).toContainText('Checkout v1.4.2 showed $29.48');
  await expect(page.locator('.event')).toHaveCount(4);
  await expect(page.locator('.event-tick')).toHaveCount(1);
  await expect(page.locator('.event.is-first-fail')).toHaveAttribute('data-index', '3');
  await expect(page.locator('.event[aria-pressed="true"]')).toHaveAttribute('data-index', '3');
  await expect(page.locator('#stepLabel')).toHaveText('First mismatch');
  await expect(page.frameLocator('#frameBuggy').locator('[data-testid="total"]')).toHaveText('$29.48');
  await expect(page.frameLocator('#frameFixed').locator('[data-testid="total"]')).toHaveText('$28.80');
  await page.screenshot({ path: 'test-results/evidence/mismatch-desktop.png', fullPage: false });

  // Pruning the quantity change must warn that reproduction is lost, then replay cleanly.
  await page.getByRole('button', { name: 'Remove step' }).click();
  await expect(page.locator('#alert')).toContainText('drops the last price mismatch');
  await expect(page.locator('#alert')).toBeVisible();
  await page.getByRole('button', { name: 'Cut it anyway' }).click();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('#findingText')).toContainText('No divergence');
  await expect(page.locator('.event')).toHaveCount(3);
  await expect(page.locator('.event-tick')).toHaveCount(0);
  await expect(page.frameLocator('#frameBuggy').locator('[data-testid="total"]')).toHaveText('$22.68');
  await expect(page.frameLocator('#frameFixed').locator('[data-testid="total"]')).toHaveText('$22.68');

  // Undo restores the cut clip and its evidence without re-recording.
  await page.locator('#undoBtn').click();
  await expect(page.locator('.event')).toHaveCount(4);
  await expect(page.locator('.event-tick')).toHaveCount(1);
  await expect(page.locator('#findingText')).toContainText('Checkout v1.4.2 showed $29.48');

  // Reload is a second use of saved evidence, not a blank slate.
  await page.reload();
  await expect(page.locator('#recordBtn')).toBeEnabled();
  await expect(page.frameLocator('#frameBuggy').locator('[data-testid="increment-journal"]')).toBeVisible();
  await expect(page.locator('.event')).toHaveCount(4);
  await expect(page.locator('.event-tick')).toHaveCount(1);
  await expect(page.locator('.event[aria-pressed="true"]')).toHaveAttribute('data-index', '3');
  await expect(page.locator('#findingText')).toContainText('Checkout v1.4.2 showed $29.48');
  await expect(page.frameLocator('#frameBuggy').locator('[data-testid="total"]')).toHaveText('$29.48');

  await page.locator('#replayBtn').click();
  await expect(page.locator('#transportMode')).toHaveText('Replaying');
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('.event-tick')).toHaveCount(1);
  await expect(page.locator('#findingText')).toContainText('expected $28.80');

  const [specDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportSpecBtn').click()
  ]);
  expect(specDownload.suggestedFilename()).toBe('cutline-recording.spec.js');
  const spec = await fs.readFile(await specDownload.path(), 'utf8');
  expect(spec).toContain("import { test, expect } from '@playwright/test';");
  expect(spec).toContain('RECORDED_BUGGY_TOTAL = 2948');
  expect(spec).toContain('EXPECTED_FINAL_TOTAL = 2880');
  expect(spec).toContain('locator(' + JSON.stringify('[data-testid="increment-pen"]') + ').click()');

  const [reportDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportReportBtn').click()
  ]);
  expect(reportDownload.suggestedFilename()).toBe('cutline-report.md');
  const report = await fs.readFile(await reportDownload.path(), 'utf8');
  expect(report).toContain('# Checkout price invariant report');
  expect(report).toContain('First divergence: step 4');
  expect(report).toContain('The first failing step');
  expect(report).toContain('| 4 | a-04 | Increase All-weather pen quantity | $32.00 | $28.80 | $29.48 | $28.80 | fails |');
});

test('clean sequence matches on both builds and leaves no tick', async ({ page }) => {
  await page.goto(APP);
  await waitForReady(page);
  await page.locator('#recordBtn').click();
  const buggy = page.frameLocator('#frameBuggy');
  await buggy.locator('[data-testid="add-pouch"]').click();
  await buggy.locator('[data-testid="add-pen"]').click();
  await buggy.locator('[data-testid="apply-save10"]').click();
  await page.locator('#recordBtn').click();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('#findingText')).toContainText('No divergence');
  await expect(page.locator('.event')).toHaveCount(3);
  await expect(page.locator('.event-tick')).toHaveCount(0);
  await expect(page.frameLocator('#frameBuggy').locator('[data-testid="total"]')).toHaveText('$19.17');
  await expect(page.frameLocator('#frameFixed').locator('[data-testid="total"]')).toHaveText('$19.17');
  await expect(page.locator('#exportSpecBtn')).toBeEnabled();
});

test('recording with no actions stops cleanly and keeps the empty state', async ({ page }) => {
  await page.goto(APP);
  await waitForReady(page);
  await page.locator('#recordBtn').click();
  await expect(page.locator('#findingText')).toContainText('Recording. Add an item');
  await page.locator('#recordBtn').click();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('.empty-strip')).toContainText('No actions yet');
  await expect(page.locator('#replayBtn')).toBeDisabled();
  await expect(page.locator('#exportSpecBtn')).toBeDisabled();
  await expect(page.locator('#exportReportBtn')).toBeDisabled();
});

test('malformed imports are rejected, valid imports replay, and retry succeeds', async ({ page }) => {
  await page.goto(APP);
  await waitForReady(page);

  await page.locator('#importInput').setInputFiles({
    name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{ "schema": ')
  });
  await expect(page.locator('#alert')).toContainText('not valid JSON');
  await expect(page.locator('.event')).toHaveCount(0);

  await page.locator('#importInput').setInputFiles(path.join(__dirname, '..', 'examples', 'recording-not-a-recording.json'));
  await expect(page.locator('#alert')).toContainText('Import rejected');
  await expect(page.locator('#alert')).toContainText('not a supported sample action');
  await expect(page.locator('.event')).toHaveCount(0);
  await expect(page.locator('#recordBtn')).toBeEnabled();

  await page.locator('#importInput').setInputFiles(path.join(__dirname, '..', 'examples', 'recording-reproduces.json'));
  await expect(page.locator('#alert')).toBeHidden();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('.event')).toHaveCount(4);
  await expect(page.locator('.event-tick')).toHaveCount(1);
  await expect(page.locator('#findingText')).toContainText('Checkout v1.4.2 showed $29.48');

  await page.locator('#importInput').setInputFiles(path.join(__dirname, '..', 'examples', 'recording-clean.json'));
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('.event')).toHaveCount(3);
  await expect(page.locator('.event-tick')).toHaveCount(0);
  await expect(page.locator('#findingText')).toContainText('No divergence');

  // The next attempt can be a fresh capture after an import.
  await page.locator('#recordBtn').click();
  await expect(page.locator('#recordBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.event')).toHaveCount(0);
});

test('portrait uses a version switch and keeps the action strip below the storefront', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(APP);
  await waitForReady(page);
  await expect(page.locator('.version-switch')).toBeVisible();
  await expect(page.locator('#showBuggyBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#paneBuggy')).toBeVisible();
  await expect(page.locator('#paneFixed')).toBeHidden();

  await page.locator('#showFixedBtn').click();
  await expect(page.locator('#showFixedBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#paneFixed')).toBeVisible();
  await expect(page.locator('#paneBuggy')).toBeHidden();
  await page.locator('#showBuggyBtn').click();

  const boxes = await page.evaluate(() => {
    const pane = document.querySelector('#paneBuggy').getBoundingClientRect();
    const timeline = document.querySelector('.timeline').getBoundingClientRect();
    return { paneBottom: pane.bottom, timelineTop: timeline.top, scrollWidth: document.documentElement.scrollWidth, width: window.innerWidth };
  });
  expect(boxes.timelineTop).toBeGreaterThanOrEqual(boxes.paneBottom - 1);
  expect(boxes.scrollWidth).toBeLessThanOrEqual(boxes.width + 1);

  await page.locator('#recordBtn').click();
  const buggy = page.frameLocator('#frameBuggy');
  await buggy.locator('[data-testid="add-journal"]').click();
  await buggy.locator('[data-testid="add-pen"]').click();
  await buggy.locator('[data-testid="apply-save10"]').click();
  await buggy.locator('[data-testid="increment-pen"]').click();
  await page.locator('#recordBtn').click();
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('.event-tick')).toHaveCount(1);
  await expect(page.locator('#findingText')).toContainText('Checkout v1.4.2 showed $29.48');
  await page.screenshot({ path: 'test-results/evidence/mismatch-portrait.png', fullPage: true });
});

test('keyboard-only: start recording, activate checkout controls, stop, and step with arrows', async ({ page }) => {
  await page.goto(APP);
  await waitForReady(page);
  await page.locator('#recordBtn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#recordBtn')).toHaveAttribute('aria-pressed', 'true');

  const buggy = page.frameLocator('#frameBuggy');
  await buggy.locator('[data-testid="add-journal"]').focus();
  await page.keyboard.press('Enter');
  await buggy.locator('[data-testid="add-pen"]').focus();
  await page.keyboard.press('Enter');
  await buggy.locator('[data-testid="apply-save10"]').focus();
  await page.keyboard.press('Enter');
  await buggy.locator('[data-testid="increment-pen"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.event')).toHaveCount(4);

  await page.locator('#recordBtn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#transportMode')).toHaveText('Idle');
  await expect(page.locator('.event[aria-pressed="true"]')).toHaveAttribute('data-index', '3');

  await page.locator('.event[data-index="0"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.event[aria-pressed="true"]')).toHaveAttribute('data-index', '1');
  await expect(page.locator('.event[data-index="1"]')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.locator('.event[aria-pressed="true"]')).toHaveAttribute('data-index', '3');
  await page.keyboard.press('Home');
  await expect(page.locator('.event[aria-pressed="true"]')).toHaveAttribute('data-index', '0');

  // Tab reaches the cut control with a visible focus ring supplied by CSS.
  await page.locator('.cut-btn').focus();
  await expect(page.locator('.cut-btn')).toBeFocused();
  const outline = await page.locator('.cut-btn').evaluate((node) => getComputedStyle(node).outlineStyle);
  expect(outline).not.toBe('none');
});
