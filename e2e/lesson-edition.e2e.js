import { expect, test } from '@playwright/test';
import { installHooks, openBook, expectNoSidewaysScroll, openApp, pathNode, showUnit } from './helpers.js';

installHooks();

test('олигополия открывается на Пути, теория и разбор используют общий экран урока', async ({ page }) => {
  await page.addInitScript(() => {
    const at = Date.now() - 86400000;
    localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { units: { oligopoly: { tested: at } } } }));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const unit = await showUnit(page, 'oligopoly');
  await expect(unit.getByTestId('path-lesson')).toHaveCount(10);
  await pathNode(page, 'ol-i1').click();
  await page.getByTestId('lesson-start').click();
  const lesson = page.getByTestId('lesson');
  const card = lesson.getByTestId('lesson-card');
  await expect(card).toContainText('Два перевозчика');
  await expect(card).toContainText('80 + 80 = 160');
  await expect(lesson).toHaveClass(/lesson-ui/);
  await expect(card).toHaveCSS('animation-name', 'lesson-enter');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(card).toHaveCSS('animation-name', 'none');
  await lesson.getByRole('button', { name: 'Выйти из урока' }).click();
  await expect(lesson).toHaveCount(0);

  const graphStop = unit.locator('[data-testid=path-extra][data-id=graph-cournot]');
  await graphStop.click();
  await page.getByTestId('extra-start').click();
  const graph = page.getByTestId('graph-lesson');
  await expect(graph).toHaveClass(/lesson-ui/);
  await expect(graph.getByTestId('graph-text')).toContainText('выпуск первой фирмы');
  expect(errors).toEqual([]);
});

test('в учебнике меняются обе прибыли и итог за день', async ({ page }) => {
  await openApp(page, '/', '{}', { tab: 'path' });
  await openBook(page);
  await page.getByTestId('textbook').getByRole('button', { name: /Олигополия и картели/ }).first().click();
  const sim = page.getByRole('region', { name: 'Рейсы и прибыль' });
  const trip = (name, n) => sim.getByRole('group', { name }).getByRole('button', { name: n + ' рейса' }).click();
  await expect(sim).toContainText('80 + 80 = 160');
  await trip('Тимур', 3);
  await expect(sim).toContainText('110 + 40 = 150');
  await trip('Гриша', 3);
  await expect(sim).toContainText('60 + 60 = 120');
  await trip('Тимур', 2);
  await expect(sim).toContainText('40 + 110 = 150');
  await sim.locator('summary').click();
  await expectNoSidewaysScroll(page);
});
