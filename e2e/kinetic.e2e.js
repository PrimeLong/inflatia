import { test, expect } from '@playwright/test';
import { installHooks, openApp, expectNoSidewaysScroll, openTab } from './helpers.js';

installHooks();

test('новый Путь — движение, переход к юниту, общая тема', async ({ page }) => {
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const hero = page.getByTestId('course-hero');
  await expect(hero).toBeVisible({ timeout: 15000 });
  await expect(hero.locator('canvas')).toBeVisible();
  await hero.getByRole('button', { name: 'Остановить анимацию' }).click();
  await expect(hero.getByRole('button', { name: 'Включить анимацию' })).toBeVisible();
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
