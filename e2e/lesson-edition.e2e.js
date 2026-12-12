import { expect, test } from '@playwright/test';
import { installHooks, openApp, pathNode, showUnit } from './helpers.js';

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

test('видеоурок Курно воспроизводится и открывает вопрос', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('ems-textbook-v1', JSON.stringify({learn:{units:{oligopoly:{tested:Date.now()-86400000}}}})));
  const {errors} = await openApp(page, '/', '{}', {tab:'path'});
  const unit = await showUnit(page,'oligopoly');
  await unit.locator('.cinema-entry').click();
  const video = unit.locator('video');
  await expect.poll(()=>video.evaluate(el=>el.currentTime)).toBeGreaterThan(0);
  await expect(video).toHaveAttribute('poster', '/cournot.webp?v=3');
  await video.evaluate(el=>{el.textTracks[0].mode='showing';});
  await expect.poll(()=>video.evaluate(el=>el.textTracks[0].cues?.length)).toBe(19);
  expect(await video.evaluate(el=>el.duration)).toBeCloseTo(90, 1);
  await video.evaluate(el=>{el.currentTime=el.duration-.3;});
  await unit.getByRole('button',{name:'Вверх',exact:true}).click();
  await expect(unit.getByRole('status')).toContainText('Верно');
  expect(errors).toEqual([]);
});
