import { test, expect } from '@playwright/test';
import { installHooks, openApp, expectNoSidewaysScroll, openTab } from './helpers.js';

installHooks();

test('вход: знак на приветствии учитывает системную настройку без кнопки паузы', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openApp(page, '/', '{}', { tab: null });
  const hero = page.getByTestId('course-hero');
  await expect(hero).toHaveAttribute('data-still', 'false');
  await expect(hero.locator('canvas')).toBeVisible();
  await expect(hero.getByRole('button')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hero).toHaveAttribute('data-still', 'true');
  await expect(hero.locator('img')).toBeVisible();
  await expect(hero.locator('canvas')).not.toHaveAttribute('data-ready', 'true');
});

test('новый Путь — пять уровней, переход к юниту, общая тема', async ({ page }) => {
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const hero = page.getByTestId('course-hero');
  await expect(hero).toBeVisible({ timeout: 15000 });
  await expect(hero.locator('.kx-title')).not.toBeEmpty();
  await expect(hero.locator('canvas')).toHaveCount(0);
  await page.getByTestId('level-switch-open').click();
  const levels = page.getByTestId('level-pick');
  await expect(levels).toHaveCount(5);
  const art = await levels.evaluateAll(rows => rows.map(row => getComputedStyle(row).getPropertyValue('--sculpt')));
  expect(new Set(art).size).toBe(5);
  await page.keyboard.press('Escape');
  await expectNoSidewaysScroll(page);
  await hero.getByRole('button', { name: 'Открыть путь' }).click();
  await expect(page.locator('[data-testid="path-unit"]').first()).toBeInViewport();
  await openTab(page, 'book');
  await expect(page.locator('[data-ds-theme="ink"] .book-hero')).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test('системное уменьшение движения и светлый режим', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('ems-learn-dark', '0'));
  await openApp(page, '/', '{}', { tab: 'path' });
  await expect(page.locator('[data-ds-theme="paper"] [data-testid="course-hero"]')).toBeVisible();
  await expect(page.getByTestId('course-hero').getByRole('button', { name: 'Остановить анимацию' })).toHaveCount(0);
});

test('обложки разделов загружаются без горизонтальной прокрутки', async ({ page }) => {
  test.setTimeout(100_000);
  await page.addInitScript(() => {
    const at = Date.now() - 86400000;
    localStorage.setItem('ems-textbook-v1', JSON.stringify({
      learn: { units: { oligopoly: { tested: at } }, lessons: { 'sc-i1': { at, best: 100, runs: 1 } } },
    }));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  for (const [tab, cover, asset] of [
    ['book', '.library-art', 'book'],
    ['shop', '.sh-head', 'coin'],
    ['league', '.achievement-cover', 'cup'],
    ['profile', '.achievement-cover', 'star'],
    ['world', '.world-cover', 'planet'],
  ]) {
    await openTab(page, tab);
    const art = page.locator(cover);
    await expect(art).toBeVisible();
    const src = await art.evaluate((el, pseudo) => getComputedStyle(el, pseudo).backgroundImage,
      tab === 'book' ? null : '::after');
    expect(src).toContain('ui-' + asset);
    await art.evaluate(async (_, url) => {
      const image = new Image();
      image.src = url.slice(5, -2);
      await image.decode();
    }, src);
    await expectNoSidewaysScroll(page);
  }
  expect(errors).toEqual([]);
});
