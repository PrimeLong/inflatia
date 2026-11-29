import { test, expect } from '@playwright/test';
import { openApp, startLesson, answerExercise, withTestFlag, installHooks } from './helpers.js';
installHooks();
const S = '/tmp/claude-0/-home-user-inflatia/8e446442-495e-5397-85f4-799143209a79/scratchpad/c';
const IDS = ['sc-i1', 'sc-i1b', 'sc-l1', 'sc-l2', 'sc-i2', 'sc-l3', 'sc-l4', 'sc-l5', 'sc-l6', 'sc-w', 'sc-s1', 'sc-radio', 'sc-g', 'sc-rev', 'sc-sum', 'lm-i1', 'lm-l1', 'lm-i2', 'lm-l2', 'lm-w', 'lm-s1', 'lm-radio', 'lm-g', 'lm-rev', 'lm-sum', 'hh-i1', 'hh-l1', 'hh-i2', 'hh-l2', 'hh-w', 'hh-s1', 'hh-radio', 'hh-g', 'hh-rev', 'hh-sum', 'tr-i1', 'tr-l1', 'tr-i2', 'tr-l2', 'tr-w', 'tr-s1', 'tr-radio', 'tr-g', 'tr-rev', 'tr-sum'];
const seed = (page) => page.addInitScript((ids) => { if (localStorage.getItem('ems-textbook-v1')) return; const at = Date.now() - 86400000; localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: Object.fromEntries(ids.map((id) => [id, { at, runs: 1, best: 90 }])) } })); }, IDS);
async function until(page, pred, shot) {
  for (let i = 0; i < 60; i += 1) {
    const card = page.getByTestId('lesson-card');
    if (await card.isVisible()) {
      const txt = await card.innerText();
      if (pred('card', txt)) { await page.screenshot({ path: shot }); return true; }
      await page.getByTestId('lesson').locator('.ln-foot button').last().click(); await page.waitForTimeout(200); continue;
    }
    const ex = page.getByTestId('ex');
    if (await ex.isVisible()) {
      const id = await ex.getAttribute('data-id');
      console.log('EX', id); if (pred('ex', id)) return true;
      await answerExercise(page); await page.getByRole('button', { name: 'Дальше', exact: true }).click(); await page.waitForTimeout(150); continue;
    }
    await page.waitForTimeout(200);
  }
  return false;
}
test('tmp complaints shots', async ({ page }, info) => {
  test.setTimeout(240000);
  await withTestFlag(page); await seed(page);
  await openApp(page, '/', '{}', { tab: 'path' });
  const P = info.project.name;
  await startLesson(page, 'tr-l2');
  await until(page, (k, v) => k === 'ex' && v === 'tr-e2-shift', '');
  await page.screenshot({ path: `${S}/shift-before-${P}.png` });
  await answerExercise(page, { wrong: false });
  for (const t of [300, 900, 1600]) { await page.waitForTimeout(t === 300 ? 300 : t - 300); await page.screenshot({ path: `${S}/shift-after-${t}-${P}.png` }); }
});
