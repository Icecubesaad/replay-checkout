// @ts-check
// Verifies the checked-in standalone fixture that exported Cutline specs target.
// The default stale-discount sequence is add journal, add pen, apply SAVE10, increment pen.
const { test, expect } = require('@playwright/test');

const FIXTURE = '/tests/fixtures/storefront.html';

async function runStaleSequence(page) {
  await page.locator('[data-testid="add-journal"]').click();
  await page.locator('[data-testid="add-pen"]').click();
  await page.locator('[data-testid="apply-save10"]').click();
  await page.locator('[data-testid="increment-pen"]').click();
}

async function readTotal(page) {
  const text = await page.locator('[data-testid="total"]').textContent();
  return Math.round(Number(String(text).replace(/[^0-9.-]/g, '')) * 100);
}

test.describe('sample checkout pricing fixture', () => {
  test('buggy build shows a stale discount after the quantity change', async ({ page }) => {
    await page.goto(`${FIXTURE}?version=buggy`);
    await runStaleSequence(page);
    const subtotal = Number(await page.locator('#state').getAttribute('data-subtotal'));
    const voucher = await page.locator('#state').getAttribute('data-voucher');
    const invariant = subtotal - (voucher === 'SAVE10' ? Math.round(subtotal * 0.1) : 0);
    expect(subtotal).toBe(3200);
    expect(invariant).toBe(2880);
    expect(await readTotal(page)).toBe(2948);
    expect(await readTotal(page)).not.toBe(invariant);
  });

  test('corrected build keeps the discount on the current subtotal', async ({ page }) => {
    await page.goto(`${FIXTURE}?version=fixed`);
    await runStaleSequence(page);
    const subtotal = Number(await page.locator('#state').getAttribute('data-subtotal'));
    const invariant = subtotal - Math.round(subtotal * 0.1);
    expect(subtotal).toBe(3200);
    expect(invariant).toBe(2880);
    expect(await readTotal(page)).toBe(2880);
  });

  test('a clean replay without a post-voucher change matches on both builds', async ({ page }) => {
    for (const version of ['buggy', 'fixed']) {
      await page.goto(`${FIXTURE}?version=${version}`);
      await page.locator('[data-testid="add-journal"]').click();
      await page.locator('[data-testid="add-pen"]').click();
      await page.locator('[data-testid="apply-save10"]').click();
      expect(await readTotal(page)).toBe(2268);
    }
  });

  test('removing the discount step removes the bug on both builds', async ({ page }) => {
    for (const version of ['buggy', 'fixed']) {
      await page.goto(`${FIXTURE}?version=${version}`);
      await page.locator('[data-testid="add-journal"]').click();
      await page.locator('[data-testid="add-pen"]').click();
      await page.locator('[data-testid="increment-pen"]').click();
      expect(await readTotal(page)).toBe(3200);
      expect(await page.locator('#state').getAttribute('data-voucher')).toBe('');
    }
  });
});
