import { test, expect } from '@playwright/test';
import { openApp, showUnit, withTestFlag, installHooks } from './helpers.js';
installHooks();
const S = '/tmp/claude-0/-home-user-inflatia/8e446442-495e-5397-85f4-799143209a79/scratchpad/c';
const U = { sc: ['i1', 'i1b', 'l1', 'l2', 'i2', 'l3', 'l4', 'l5', 'l6', 'w', 's1', 'radio', 'g', 'rev', 'sum'], other: ['i1', 'l1', 'i2', 'l2', 'w', 's1', 'radio', 'g', 'rev', 'sum'] };
const IDS = [...U.sc.map((x) => `sc-${x}`), ...['lm', 'hh', 'tr', 'bz', 'sd', 'el', 'mf', 'mb', 'in'].flatMap((p) => U.other.map((x) => `${p}-${x}`))];
test('tmp draw shots', async ({ page }, info) => {
  test.setTimeout(180000);
  await withTestFlag(page);
  await page.addInitScript((ids) => { if (localStorage.getItem('ems-textbook-v1')) return; const at = Date.now() - 86400000; localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: Object.fromEntries(ids.map((id) => [id, { at, runs: 1, best: 90 }])) } })); }, IDS);
  await openApp(page, '/', '{}', { tab: 'path' });
  for (const [unit, id] of [['household', 'draw-household'], ['money-banks', 'draw-money']]) {
    await showUnit(page, unit);
    const stop = page.locator(`[data-testid=path-extra][data-extra="draw"][data-id="${id}"]`);
    await stop.scrollIntoViewIfNeeded(); await stop.click();
    await page.getByTestId('extra-start').click();
    const g = page.getByTestId('draw-lesson');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${S}/${id}-1.png` });
    await g.getByTestId('draw-full').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${S}/${id}-1-full.png` });
    await page.keyboard.press('Escape');
    // шаг 2: решить первый
    const ink = g.getByTestId('draw-ink');
    const at = async (vx, vy) => { const b = await ink.boundingBox(); return [b.x + (vx / 360) * b.width, b.y + (vy / 290) * b.height]; };
    for (const [x, y] of JSON.parse(await ink.getAttribute('data-answer')).pts) { const [px, py] = await at(x, y); await page.mouse.click(px, py); }
    await g.getByTestId('draw-check').click(); await g.getByTestId('draw-next').click();
    await page.waitForTimeout(500);
    await g.getByTestId('draw-full').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${S}/${id}-2-full.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const sure = page.getByRole('button', { name: 'Выйти', exact: true });
    if (await sure.isVisible().catch(() => false)) await sure.click();
    await page.waitForTimeout(500);
  }
});
