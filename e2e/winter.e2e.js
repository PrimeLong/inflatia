import { test, expect } from '@playwright/test';
import { bookBack, expectNoSidewaysScroll, installHooks, openApp, openTab } from './helpers.js';

installHooks();

test('зимняя ярмарка: даты, разбор, награда и возвращение на Путь', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T12:00:00'));
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await expect(page.getByTestId('atlas')).toHaveAttribute('data-winter-map', 'true');
  await expect(page.getByTestId('shell')).toHaveAttribute('data-winter', 'true');
  const entry = page.getByTestId('winter-entry');
  await entry.click();
  const calendar = page.getByTestId('winter-calendar');
  await expect(calendar.getByRole('button', { name: /^6 декабря/ })).toHaveAttribute('aria-current', 'date');
  await expect(calendar.getByRole('button', { name: /^7 декабря/ })).toBeDisabled();
  await calendar.getByRole('button', { name: /^1 декабря/ }).click();
  await expect(calendar.getByRole('heading', { name: 'Первый снег' })).toBeVisible();
  await calendar.getByLabel('Ваш ответ').fill('1');
  await calendar.getByRole('button', { name: 'Проверить' }).click();
  await expect(calendar.getByRole('status')).toContainText('Пока не сходится');
  await calendar.getByLabel('Ваш ответ').fill('750');
  await calendar.getByRole('button', { name: 'Проверить' }).click();
  await expect(calendar.getByRole('status')).toContainText('Награда получена');
  await expect(calendar.getByRole('button', { name: /1 декабря.*награда получена/ }).first()).toHaveAttribute('aria-pressed', 'true');
  await expectNoSidewaysScroll(page);
  await calendar.getByRole('button', { name: 'Закрыть календарь' }).click();
  await expect(calendar).toHaveCount(0);
  await expect(entry).toBeFocused();
  expect(errors).toEqual([]);
});

test('лаборатория: меняет кривую, сохраняет масштаб, добавляет и убирает функции', async ({ page }) => {
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await openTab(page, 'book');
  await page.getByRole('button', { name: 'Лаборатория функций' }).click();
  const lab = page.getByTestId('function-lab');
  const market = lab.locator('.lab-grid:visible');
  const curve = market.getByTestId('plane-curve').first();
  const stage = market.getByTestId('plane-stage');
  const initialCurve = await curve.getAttribute('d');
  const initialScale = await stage.getAttribute('data-y1');
  expect(initialCurve).toBeTruthy();
  const slider = lab.getByRole('slider', { name: /Начальная цена/ });
  await slider.press('ArrowRight');
  await expect.poll(() => curve.getAttribute('d')).not.toBe(initialCurve);
  await expect(stage).toHaveAttribute('data-y1', initialScale);
  await lab.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(market.getByTestId('plane-curve')).toHaveCount(2);
  await lab.getByRole('button', { name: 'Удалить: Предложение 2' }).click();
  await expect(market.getByTestId('plane-curve')).toHaveCount(1);
  await lab.getByRole('button', { name: 'Фирма', exact: true }).click();
  await expect(lab.getByRole('heading', { name: 'Выручка 1' })).toBeVisible();
  await lab.getByRole('button', { name: 'Рынок', exact: true }).click();
  await expect(slider).toHaveValue('81');
  await expectNoSidewaysScroll(page);
  await bookBack(page);
  await expect(page.getByTestId('textbook')).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});
