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
  const dates = calendar.getByRole('button', { name: 'Календарь декабря' });
  const chooseDay = async (name) => {
    if (await dates.isVisible() && await dates.getAttribute('aria-expanded') === 'false') await dates.click();
    await calendar.getByRole('button', { name }).click();
  };
  if (await dates.isVisible()) await dates.click();
  await expect(calendar.getByRole('button', { name: /^6 декабря/ })).toHaveAttribute('aria-current', 'date');
  await expect(calendar.getByRole('button', { name: /^7 декабря/ })).toBeDisabled();
  await chooseDay(/^1 декабря/);
  await expect(calendar.getByRole('heading', { name: 'Первый снег' })).toBeVisible();
  await expect(calendar.getByRole('region', { name: 'Лекция' }).locator('p')).toHaveCount(2);
  await calendar.getByRole('button', { name: 'К заданию' }).click();
  await expect(calendar.getByRole('heading', { name: 'Задача дня' })).toBeFocused();
  await calendar.getByLabel(/Ваш ответ/).fill('1');
  await calendar.getByRole('button', { name: 'Проверить' }).click();
  await expect(calendar.getByRole('status').filter({ hasText: 'Пока не сходится' })).toContainText('Вычтите резерв');
  await calendar.getByLabel(/Ваш ответ/).fill('750');
  await calendar.getByRole('button', { name: 'Проверить' }).click();
  await expect(calendar.getByRole('status').filter({ hasText: 'Верно' })).toContainText('750 крон');
  await expect(calendar.getByText('Награда получена', { exact: true })).toHaveCount(0);
  await chooseDay(/^2 декабря/);
  await expect(calendar.getByRole('table', { name: 'Прогноз пекарни' })).toBeVisible();
  await calendar.getByRole('button', { name: 'Закрыть календарь' }).click();
  await openTab(page, 'book');
  await openTab(page, 'path');
  await page.getByTestId('winter-entry').click();
  await chooseDay(/^1 декабря.*начато/);
  await calendar.getByRole('button', { name: 'К следующему шагу' }).click();
  await calendar.getByRole('radio', { name: 'Гирлянда за 480 и коврики за 270' }).check();
  await calendar.getByRole('button', { name: 'Проверить' }).click();
  await expect(calendar.getByText('Награда получена', { exact: true })).toBeVisible();
  await expect(calendar.getByText('Первый комплект стоит ровно 750 крон', { exact: false })).toBeVisible();
  if (await dates.isVisible()) await dates.click();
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
  await expect(market.getByTestId('lab-equilibrium')).toContainText('36,3 ед. · 41,1 кр./ед.');
  await lab.getByRole('button', { name: 'Удалить: Предложение 2' }).click();
  await expect(market.getByTestId('plane-curve')).toHaveCount(1);
  await expect(market.getByTestId('lab-equilibrium')).toHaveCount(0);
  await lab.getByRole('button', { name: 'Фирма', exact: true }).click();
  await expect(lab.getByRole('heading', { name: 'Выручка 1' })).toBeVisible();
  await lab.getByRole('button', { name: 'Рынок', exact: true }).click();
  await expect(slider).toHaveValue('81');
  await expectNoSidewaysScroll(page);
  await bookBack(page);
  await expect(page.getByTestId('textbook')).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});

test('зимняя витрина открывает четыре отдела без горизонтальной прокрутки',async ({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-12T12:00:00Z'));
  await page.addInitScript(()=>{
    const at=Date.now()-86400000;
    localStorage.setItem('ems-textbook-v1',JSON.stringify({learn:{lessons:{'sc-i1':{at,runs:1,best:90},'sc-i1b':{at,runs:1,best:90}}}}));
  });
  const {errors}=await openApp(page,'/','{}',{tab:'shop'});
  const fair=page.locator('.ice-shop');
  for(const [i,id] of ['ushanka','desk-ice','rec-aurora','theme-aurora'].entries()){
    await fair.locator('.ice-nav button').nth(i).click();
    await expect(fair.locator('[data-item="'+id+'"]')).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
  expect(errors).toEqual([]);
});
