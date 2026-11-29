// «Спросить Инфлю» (src/learn-ask.jsx, api/ask.js; пункты владельца 29.11): вход — касание Инфли в шапке урока. Сервер подменён: ответы — заготовки, в сеть не ходим.
import { test, expect } from '@playwright/test';
import { openApp, startLesson, answerExercise, withTestFlag, installHooks } from './helpers.js';

installHooks();

const seed = (page) => page.addInitScript(() => {
  if (localStorage.getItem('ems-textbook-v1')) return;
  const at = Date.now() - 86400000;
  localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: { 'sc-i1': { at, runs: 1, best: 90 }, 'sc-i1b': { at, runs: 1, best: 90 } } } }));
});
const hinted = (page) => page.evaluate(() => ((JSON.parse(localStorage.getItem('ems-textbook-v1') || '{}').learn || {}).hinted || []).map((h) => h.id));

test('«Спросить Инфлю»: до ответа — подсказка без ответа и задание «с подсказкой»; после — разбор без штрафа', async ({ page, isMobile }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  // после openApp: его подмена всех /api/** иначе перекрыла бы эту
  const sent = [];
  await page.route('**/api/ask', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":40}' });
    const body = route.request().postDataJSON();
    sent.push(body);
    await new Promise((r) => setTimeout(r, 400));
    const answer = body.mode === 'before' ? 'Давайте без готового ответа: что здесь ограничено?' : 'Да, так и есть: выбор — это отказ от другого.';
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ answer, left: 40 - sent.length, mode: body.mode }) });
  });
  await startLesson(page, 'sc-l1');
  const ex = page.getByTestId('ex');
  await expect(ex).toBeVisible();
  const firstId = await ex.getAttribute('data-id');

  // до ответа: касание Инфли в шапке; отдельной кнопки «Спросить» и ссылки под разбором нет
  await expect(page.getByRole('button', { name: 'Спросить', exact: true })).toHaveCount(0);
  const open = page.getByTestId('ask-open');
  await expect(open.getByTestId('infla')).toBeVisible();
  await expect(open).toHaveAttribute('data-mode', 'before');
  await open.click();
  const panel = page.getByTestId('ask-panel');
  await expect(panel).toHaveAttribute('data-mode', 'before');
  await expect(panel.getByTestId('ask-hint-note')).toContainText('подсказка');
  // пока разговор открыт, Инфля — в нём, а не в шапке
  await expect(open).toHaveClass(/gone/);
  await panel.getByTestId('ask-chip').first().click();
  await expect(panel.getByTestId('ask-typing')).toBeVisible();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toContainText('без готового ответа');
  await expect(panel.getByTestId('ask-left')).toHaveAttribute('aria-label', 'Осталось вопросов сегодня: 39');
  expect(sent[0]).toMatchObject({ mode: 'before', question: 'Не понимаю условие' });
  expect(sent[0].context.prompt.length).toBeGreaterThan(10);
  expect(sent[0].context.answer).toBe('');
  expect(sent[0].context.correct).toBeTruthy();
  expect(sent[0].token).toBeTruthy();

  // на ПК панель справа и урок под ней доступен; на телефоне — шторка снизу
  const card = await panel.locator('section').boundingBox();
  const vp = page.viewportSize();
  if (isMobile) { expect(vp.height - (card.y + card.height)).toBeLessThan(24); expect(card.width).toBeGreaterThan(vp.width - 24); }
  else expect(card.x).toBeGreaterThan(vp.width / 2);
  await panel.getByTestId('ask-close').click();
  await expect(panel).toHaveCount(0);
  await expect(open).not.toHaveClass(/gone/);

  // ответ после вопроса — задание засчитано «с подсказкой»
  await answerExercise(page);
  await expect.poll(() => hinted(page)).toContain(firstId);

  // после ответа: снова Инфля — свой режим, ответ ученика уходит вместе с заданием, штрафа нет
  await expect(page.getByTestId('ask-open-after')).toHaveCount(0);
  await expect(open).toHaveAttribute('data-mode', 'after');
  await open.click();
  await expect(panel).toHaveAttribute('data-mode', 'after');
  await expect(panel.getByTestId('ask-hint-note')).toHaveCount(0);
  await expect(panel.getByTestId('ask-after-note')).toBeVisible();
  await expect(panel.getByTestId('ask-turn')).toHaveCount(1);
  // разговор о задании сохранился: прежний вопрос и ответ на месте, дальше — разделитель
  await expect(panel.locator('[data-testid=ask-msg][data-role=user]')).toHaveCount(1);
  await panel.getByTestId('ask-input').fill('Почему это верно?');
  await panel.getByTestId('ask-input').press('Enter');
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]').last()).toContainText('выбор — это отказ');
  expect(sent[1]).toMatchObject({ mode: 'after', question: 'Почему это верно?' });
  expect(sent[1].context.answer).toBeTruthy();
  expect(sent[1].context.ok).toBe(true);
  expect(sent[1].history.map((h) => h.role)).toEqual(['user', 'assistant']);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: 'Дальше', exact: true }).click();

  // следующее задание: сначала ответ, потом вопрос — «с подсказкой» не помечается
  const secondId = await ex.getAttribute('data-id');
  await answerExercise(page);
  await page.getByTestId('ask-open').click();
  await panel.getByTestId('ask-chip').first().click();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toHaveCount(1);
  expect(sent[2].mode).toBe('after');
  expect(await hinted(page)).not.toContain(secondId);
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю»: не подключён — кнопки нет ни до, ни после ответа', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await page.route('**/api/ask', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":false,"perDay":40}' }));
  await startLesson(page, 'sc-l1');
  const ex = page.getByTestId('ex');
  await expect(ex).toBeVisible();
  await expect(page.getByTestId('ask-open')).toHaveCount(0);
  // Инфля в шапке — обычная, откликается на касание как везде
  await expect(page.getByTestId('lesson').getByTestId('infla')).toBeVisible();
  await answerExercise(page);
  await expect(page.getByTestId('ask-open')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю»: отключили, пока урок открыт, — спокойное «ещё не подключён», без «Ещё раз»', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await page.route('**/api/ask', (route) => (route.request().method() === 'GET'
    ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":40}' })
    : route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Помощник пока не подключён', off: true }) })));
  await startLesson(page, 'sc-l1');
  await page.getByTestId('ask-open').click();
  const panel = page.getByTestId('ask-panel');
  await expect(panel.getByTestId('ask-input')).toHaveAttribute('placeholder', /без личных данных/);
  await panel.getByTestId('ask-chip').nth(1).click();
  await expect(panel.getByTestId('ask-off')).toContainText('помощник ещё не подключён');
  await expect(panel.getByTestId('ask-retry')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// подключённый помощник с мгновенным ответом — для тестов карточки
const askOn = (page) => page.route('**/api/ask', (route) => (route.request().method() === 'GET'
  ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":40}' })
  : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ answer: 'Подумайте, что ограничено.', left: 39, mode: 'before' }) })));

test('«Спросить Инфлю»: открывается без мигания — карточка проявляется один раз, содержимое не гаснет', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await askOn(page);
  await startLesson(page, 'sc-l1');
  // код разговора подгружен заранее
  await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((e) => /learn-ask/.test(e.name)))).toBe(true);
  await page.evaluate(() => {
    window.__op = [];
    const t0 = performance.now();
    const f = () => {
      const c = document.querySelector('[data-testid=ask-panel] .ak-card'); const h = c && c.querySelector('.ak-head');
      if (c) window.__op.push([+getComputedStyle(c).opacity, +getComputedStyle(h).opacity]);
      if (performance.now() - t0 < 1500) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await page.getByTestId('ask-open').click();
  await page.waitForTimeout(1600);
  const op = await page.evaluate(() => window.__op);
  expect(op.length).toBeGreaterThan(5);
  const full = op.findIndex(([c]) => c >= 0.99);
  expect(full).toBeGreaterThanOrEqual(0);
  // проявилась — и больше не гаснет; шапка не мигает отдельно от карточки
  expect(op.slice(full).every(([c]) => c >= 0.99)).toBe(true);
  expect(op.every(([, h]) => h >= 0.99)).toBe(true);
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю»: карточку двигают и растягивают — на ПК место помнится, двойной щелчок — обратно; на телефоне тянут высоту и смахивают вниз', async ({ page, isMobile }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await askOn(page);
  await startLesson(page, 'sc-l1');
  const lesson = page.getByTestId('lesson');
  await page.getByTestId('ask-open').click();
  const panel = page.getByTestId('ask-panel');
  const cardBox = () => panel.locator('section').boundingBox();
  await page.waitForTimeout(800);
  const head = page.getByTestId('ask-head');
  const hb = await head.boundingBox();
  const at = { x: hb.x + 90, y: hb.y + hb.height / 2 };
  const before = await cardBox();
  if (!isMobile) {
    await expect(lesson).toHaveClass(/asking/);
    // за шапку — в другое место; урок больше не сдвинут
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    await page.mouse.move(at.x - 200, at.y + 60, { steps: 6 }); await page.mouse.move(at.x - 300, at.y + 100, { steps: 6 });
    await page.mouse.up();
    const moved = await cardBox();
    expect(Math.round(moved.x)).toBe(Math.round(before.x - 300));
    expect(Math.round(moved.y)).toBe(Math.round(before.y + 100));
    await expect(lesson).not.toHaveClass(/asking/);
    // за угол — больше
    const se = await panel.getByTestId('ask-rz-se').boundingBox();
    await page.mouse.move(se.x + se.width / 2, se.y + se.height / 2); await page.mouse.down();
    await page.mouse.move(se.x + 40, se.y + 80, { steps: 5 }); await page.mouse.up();
    const sized = await cardBox();
    expect(sized.width).toBeGreaterThan(moved.width + 20);
    expect(sized.height).toBeGreaterThan(moved.height + 40);
    // за левый край — шире влево
    const w = await panel.getByTestId('ask-rz-w').boundingBox();
    await page.mouse.move(w.x + w.width / 2, w.y + w.height / 2); await page.mouse.down();
    await page.mouse.move(w.x - 60, w.y + w.height / 2, { steps: 5 }); await page.mouse.up();
    const wider = await cardBox();
    expect(wider.x).toBeLessThan(sized.x - 40);
    expect(Math.round(wider.x + wider.width)).toBe(Math.round(sized.x + sized.width));
    // закрыли и открыли — на том же месте и того же размера
    await panel.getByTestId('ask-close').click();
    await expect(panel).toHaveCount(0);
    await page.getByTestId('ask-open').click();
    await page.waitForTimeout(800);
    const again = await cardBox();
    expect(Math.round(again.x)).toBe(Math.round(wider.x));
    expect(Math.round(again.width)).toBe(Math.round(wider.width));
    // двойной щелчок по шапке — обратно справа, урок снова сдвинут
    await page.getByTestId('ask-head').dblclick({ position: { x: 90, y: hb.height / 2 } });
    await expect.poll(async () => Math.round((await cardBox()).x)).toBe(Math.round(before.x));
    await expect(lesson).toHaveClass(/asking/);
  } else {
    // вверх — выше
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    await page.mouse.move(at.x, at.y - 160, { steps: 8 }); await page.mouse.up();
    const taller = await cardBox();
    expect(taller.height).toBeGreaterThan(before.height + 120);
    expect(Math.round(taller.y + taller.height)).toBe(Math.round(before.y + before.height));
    // вниз почти до конца — закрыть
    const hb2 = await page.getByTestId('ask-head').boundingBox();
    await page.mouse.move(at.x, hb2.y + hb2.height / 2); await page.mouse.down();
    await page.mouse.move(at.x, hb2.y + taller.height - 60, { steps: 10 }); await page.mouse.up();
    await expect(panel).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
