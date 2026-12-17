// «Спросить Инфлю» (src/learn-ask.jsx, api/ask.js; пункты владельца 29.11): вход — касание Инфли в шапке урока. Сервер подменён: ответы — заготовки, в сеть не ходим.
import { test, expect } from '@playwright/test';
import { openApp, startLesson, answerExercise, withTestFlag, installHooks, shopTab } from './helpers.js';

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
    // остаток вопросов при открытии разговора — не вопрос
    if (body.action === 'status') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":40,"left":40,"credits":0}' });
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
  await expect(panel.getByTestId('ask-left')).toHaveAttribute('aria-label', 'Осталось вопросов: 39');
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

  // следующее задание: сначала ответ, потом вопрос — «с подсказкой» не помечается. Разговор — один на урок (жалоба 01.12:
  // «она не видит контекст, не помнит, что я писал»): прежние реплики на месте, новое задание — строкой-разделителем,
  // а на сервер они уходят историей
  const secondId = await ex.getAttribute('data-id');
  await answerExercise(page);
  await page.getByTestId('ask-open').click();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toHaveCount(2);
  await expect(panel.locator('[data-testid=ask-topic][data-now=true]')).toContainText('Теперь — задание');
  await panel.getByTestId('ask-chip').first().click();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toHaveCount(3);
  await expect(panel.locator('[data-testid=ask-topic][data-now=true]')).toHaveCount(0);
  await expect(panel.getByTestId('ask-topic')).toHaveCount(1);
  expect(sent[2].mode).toBe('after');
  expect(sent[2].history.map((h) => h.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
  expect(await hinted(page)).not.toContain(secondId);
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю»: не подключён — разговора нет, но касание Инфли говорит почему и спрашивает сервер ещё раз', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  let asks = 0;
  await page.route('**/api/ask', (route) => { asks += 1; return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":false,"free":15,"perDay":15}' }); });
  await startLesson(page, 'sc-l1');
  const ex = page.getByTestId('ex');
  await expect(ex).toBeVisible();
  await expect(page.getByTestId('ask-open')).toHaveCount(0);
  // жалоба владельца 29.11: «нажимаю на Инфлю — ничего нет»: теперь подсказка, что нейросеть не подключена
  const off = page.getByTestId('ask-unavailable');
  await expect(off).toHaveAttribute('data-why', 'off');
  const before = asks;
  await off.click();
  await expect(page.getByTestId('ask-unavailable-say')).toContainText('не подключена');
  await expect.poll(() => asks).toBeGreaterThan(before);
  await expect(page.getByTestId('ask-panel')).toHaveCount(0);
  await answerExercise(page);
  await expect(page.getByTestId('ask-open')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// сайт закрыт ключом, а cookie пропуска нет: GET /api/ask получил бы 403 — помощник спрашивается по аккаунту (POST status)
test('«Спросить Инфлю»: подключён ли помощник — спрашиваем по аккаунту, а не GET без пропуска; сбой связи — не навсегда', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  let fail = true;
  const seen = [];
  await page.route('**/api/ask', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"Сайт закрыт","closed":true}' });
    const b = req.postDataJSON();
    seen.push(b.action || 'ask');
    if (b.action === 'status') {
      if (fail) return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"down"}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15,"left":15,"credits":0}' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ answer: 'Подумайте, что ограничено.', left: 14, credits: 0, mode: b.mode }) });
  });
  await startLesson(page, 'sc-l1');
  const off = page.getByTestId('ask-unavailable');
  await expect(off).toHaveAttribute('data-why', 'down');
  expect(seen[0]).toBe('status');
  // связь вернулась — касание Инфли дозванивается и сразу открывает разговор
  fail = false;
  await off.click();
  await expect(page.getByTestId('ask-panel')).toBeVisible();
  await expect(page.getByTestId('ask-unavailable')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// одна работа — одна проверка в сутки (пункт владельца 29.11, вечер); на Пути второй раз — другое задание
test('«Слушай»: «Звонок в эфир» проверен — в повторе урока другое задание; проверено и оно — сверка сама', async ({ page }) => {
  await withTestFlag(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const graded = [];
  await page.route('**/api/ask', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15}' });
    const b = route.request().postDataJSON();
    if (b.action === 'status') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15,"left":15,"credits":0}' });
    graded.push(b.context.id);
    const crit = b.context.criteria.map((c) => ({ name: c.name, max: c.max, got: c.max, why: '' }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ grade: { points: 3, max: 3, criteria: crit, comment: 'Хорошо.' }, left: 15, credits: 0 }) });
  });
  const run = async () => {
    await expect(async () => {
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('inflatia:test-run', { detail: { lessonId: 'sc-radio', only: ['sc-radio-air-q'] } })));
      await expect(page.getByTestId('ex')).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15000 });
    const ex = page.getByTestId('ex');
    await ex.getByRole('textbox', { name: 'Ваш ответ' }).fill('Время в очереди и вечер — вот цена билета.');
    await page.getByRole('button', { name: 'Ответить', exact: true }).click();
    return ex;
  };
  let ex = await run();
  await expect(ex).toContainText('бесплатный билет');
  await expect(page.getByTestId('grade-box')).toHaveAttribute('data-phase', 'done');
  const leave = async () => {
    await page.getByTestId('lesson').getByRole('button', { name: 'Выйти из урока' }).click();
    const quit = page.getByRole('button', { name: 'Выйти', exact: true });
    if (await quit.isVisible().catch(() => false)) await quit.click();
    await expect(page.getByTestId('lesson')).toHaveCount(0);
  };
  await leave();
  // второй раз — другое задание на ту же тему
  ex = await run();
  await expect(ex).toHaveAttribute('data-id', 'sc-radio-air-q~b');
  await expect(ex).toContainText('ничего не трачу');
  await expect(page.getByTestId('grade-box')).toHaveAttribute('data-phase', 'done');
  expect(graded).toEqual(['sc-radio-air-q', 'sc-radio-air-q~b']);
  await leave();
  // третий раз — исходное, но без проверки: «уже проверила сегодня», разбор — сам
  await run();
  await expect(page.getByTestId('grade-used')).toContainText('уже проверила');
  await expect(page.getByTestId('open-review')).toBeVisible();
  expect(graded).toHaveLength(2);
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю»: отключили, пока урок открыт, — спокойное «ещё не подключён», без «Ещё раз»', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  // при открытии урока помощник был подключён (status), а к вопросу его уже сняли (503)
  await page.route('**/api/ask', (route) => (route.request().method() === 'GET' || (route.request().postDataJSON() || {}).action === 'status'
    ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15,"left":15,"credits":0}' })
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
const askOn = (page, answer = 'Подумайте, что ограничено.') => page.route('**/api/ask', (route) => (route.request().method() === 'GET' || (route.request().postDataJSON() || {}).action === 'status'
  ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15,"left":15,"credits":0}' })
  : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ answer, left: 39, mode: 'before' }) })));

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
  await askOn(page, 'Сравните $q_1$ и $\\frac{q_2}{2}$.');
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
    // урок не сдвигается, пока открыт разговор (жалоба владельца 29.11, вечер)
    const card0 = await lesson.getByTestId('ex').boundingBox();
    await page.getByTestId('ask-close').click();
    await expect(panel).toHaveCount(0);
    const card1 = await lesson.getByTestId('ex').boundingBox();
    expect(Math.round(card0.x)).toBe(Math.round(card1.x));
    await page.getByTestId('ask-open').click();
    await page.waitForTimeout(800);
    // за шапку — в другое место
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    await page.mouse.move(at.x - 200, at.y + 60, { steps: 6 }); await page.mouse.move(at.x - 300, at.y + 100, { steps: 6 });
    await page.mouse.up();
    const moved = await cardBox();
    expect(Math.round(moved.x)).toBe(Math.round(before.x - 300));
    expect(Math.round(moved.y)).toBe(Math.round(before.y + 100));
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
    // двойной щелчок по шапке — обратно справа
    await page.getByTestId('ask-head').dblclick({ position: { x: 90, y: hb.height / 2 } });
    await expect.poll(async () => Math.round((await cardBox()).x)).toBe(Math.round(before.x));
  } else {
    // вверх — выше
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    await page.mouse.move(at.x, at.y - 160, { steps: 8 }); await page.mouse.up();
    const taller = await cardBox();
    expect(taller.height).toBeGreaterThan(before.height + 120);
    expect(Math.round(taller.y + taller.height)).toBe(Math.round(before.y + before.height));
    const screen = page.viewportSize();
    const input = panel.getByTestId('ask-input');
    await input.fill('Как сравнить величины?');
    await page.setViewportSize({ ...screen, height: screen.height - 280 });
    await expect(input).toBeInViewport();
    await input.press('Enter');
    await expect(panel.locator('.katex .mfrac')).toHaveCount(1);
    await expect(panel.locator('.katex .msupsub')).toHaveCount(2);
    await page.setViewportSize(screen);
    await expect.poll(async () => (await cardBox())?.height).toBeCloseTo(taller.height, 0);
    // вниз почти до конца — закрыть
    const hb2 = await page.getByTestId('ask-head').boundingBox();
    await page.mouse.move(at.x, hb2.y + hb2.height / 2); await page.mouse.down();
    await page.mouse.move(at.x, hb2.y + taller.height - 60, { steps: 10 }); await page.mouse.up();
    await expect(panel).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

// письменный ответ в «Слушай» («Звонок в эфир») проверяет Инфля по критериям (пункт владельца 29.11, п. 9)
test('«Слушай»: звонок в эфир — свой ответ, Инфля ставит баллы по критериям и пишет, что добавить', async ({ page }) => {
  await withTestFlag(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const sent = [];
  await page.route('**/api/ask', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":15}' });
    const b = route.request().postDataJSON();
    if (b.action === 'status') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15,"left":15,"credits":0}' });
    sent.push(b);
    await new Promise((r) => setTimeout(r, 300));
    const crit = b.context.criteria.map((c, i) => ({ name: c.name, max: c.max, got: i < 2 ? c.max : 0, why: i === 2 ? 'Не названо, от чего отказываются.' : '' }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ grade: { points: 2, max: 3, criteria: crit, comment: 'Главное сказано; добавьте, от чего придётся отказаться.' }, left: 14, credits: 0 }) });
  });
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('inflatia:test-run', { detail: { lessonId: 'sc-radio', only: ['sc-radio-air-q'] } })));
    await expect(page.getByTestId('ex')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  const ex = page.getByTestId('ex');
  await expect(ex).toHaveAttribute('data-kind', 'open');
  await expect(ex).toContainText('бесплатный билет');
  await ex.getByRole('textbox', { name: 'Ваш ответ' }).fill('Билет бесплатный, но за него платят временем в очереди.');
  await page.getByRole('button', { name: 'Ответить', exact: true }).click();
  const grade = page.getByTestId('grade-box');
  // пока Инфля проверяет — «Дальше» не нажать (жалоба 30.11, tr-radio-air-q)
  await expect(page.getByTestId('lesson-next')).toBeDisabled();
  await expect(page.getByTestId('lesson-next')).toHaveText('Инфля проверяет…');
  await expect(grade).toHaveAttribute('data-phase', 'done');
  await expect(page.getByTestId('lesson-next')).toBeEnabled();
  await expect(page.getByTestId('lesson-next')).toHaveText('Дальше');
  await expect(grade.getByTestId('grade-score')).toContainText('2');
  await expect(grade.getByTestId('grade-score')).toContainText('из 3');
  await expect(grade.getByTestId('grade-comment')).toContainText('от чего придётся отказаться');
  await expect(page.getByTestId('open-review')).toContainText('альтернативная стоимость');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ action: 'grade', work: 'Билет бесплатный, но за него платят временем в очереди.' });
  expect(sent[0].context.criteria).toHaveLength(3);
  expect(sent[0].context.sample).toContain('альтернативная стоимость');
  expect(errors).toEqual([]);
});

// предел вопросов: счётчик в шапке, кончились — карточка «купить 10 вопросов» прямо в разговоре; пакет — и в лавке
test('«Спросить Инфлю»: счётчик вопросов, кончились — купить 10 за монеты, не выходя из урока', async ({ page }) => {
  await withTestFlag(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('ems-textbook-v1')) return;
    const at = Date.now() - 86400000;
    localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: { 'sc-i1': { at, runs: 1, best: 90 }, 'sc-i1b': { at, runs: 1, best: 90 } }, coins: { '2026-01-01': 500 } } }));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const state = { left: 1, credits: 0, bought: [] };
  await page.route('**/api/ask', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":15}' });
    const b = route.request().postDataJSON();
    const json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (b.action === 'status') return json(200, { on: true, perDay: 15, left: state.left, credits: state.credits });
    if (b.action === 'buy') { state.bought.push(b); state.credits += 10; return json(200, { credits: state.credits }); }
    if (state.left > 0) { state.left -= 1; return json(200, { answer: 'Подумайте, что ограничено.', left: state.left, credits: state.credits, mode: b.mode }); }
    if (state.credits > 0) { state.credits -= 1; return json(200, { answer: 'Ещё подсказка: время — тоже ресурс.', left: 0, credits: state.credits, mode: b.mode }); }
    return json(429, { error: 'Бесплатные вопросы на сегодня закончились', left: 0, credits: 0, out: true });
  });
  await startLesson(page, 'sc-l1');
  await page.getByTestId('ask-open').click();
  const panel = page.getByTestId('ask-panel');
  await expect(panel.getByTestId('ask-left')).toHaveAttribute('aria-label', 'Осталось вопросов: 1');
  await panel.getByTestId('ask-chip').first().click();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toContainText('ограничено');
  await expect(panel.getByTestId('ask-left')).toHaveAttribute('aria-label', 'Осталось вопросов: 0');
  // следующий — сервер отказал: карточка с покупкой
  await panel.getByTestId('ask-input').fill('А ещё подсказку?');
  await panel.getByTestId('ask-input').press('Enter');
  const out = panel.getByTestId('ask-out');
  await expect(out).toBeVisible();
  await out.getByTestId('ask-buy').click();
  await expect(panel.getByTestId('ask-buy-result')).toContainText('+10 вопросов');
  expect(state.bought).toHaveLength(1);
  expect(state.bought[0]).toMatchObject({ action: 'buy', pack: 10 });
  // монеты списаны один раз
  const spent = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ems-textbook-v1')).learn.spent || {}).length);
  expect(spent).toBeGreaterThanOrEqual(1);
  await panel.getByTestId('ask-input').fill('Теперь можно?');
  await panel.getByTestId('ask-input').press('Enter');
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]').last()).toContainText('время — тоже ресурс');
  await panel.getByTestId('ask-close').click();
  expect(errors).toEqual([]);
});

test('лавка, «Полезное»: «10 вопросов Инфле» — остаток на сегодня, покупка за монеты зачисляет пакет на сервере', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('ems-textbook-v1')) return;
    const at = Date.now() - 86400000;
    localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: { 'sc-i1': { at, runs: 1, best: 90 }, 'sc-i1b': { at, runs: 1, best: 90 } }, coins: { '2026-01-01': 500 } } }));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'shop' });
  const state = { credits: 0, bought: 0 };
  await page.route('**/api/ask', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":15}' });
    const b = route.request().postDataJSON();
    if (b.action === 'buy') { state.bought += 1; state.credits += 10; }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ on: true, perDay: 15, left: 7, credits: state.credits }) });
  });
  await shopTab(page, 'useful');
  const card = page.getByTestId('shop-ask-pack');
  await expect(card.getByTestId('ask-pack-status')).toHaveText('Бесплатных осталось: 7 из 15');
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('ems-textbook-v1')).learn.spent || {});
  await card.getByTestId('buy-ask-pack').click();
  await expect(card.getByTestId('ask-pack-status')).toContainText('купленных: 10');
  expect(state.bought).toBe(1);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('ems-textbook-v1')).learn.spent || {});
  const sum = (o) => Object.values(o).reduce((a, x) => a + x, 0);
  expect(sum(after) - sum(before)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

// мок помощника для тестов ниже: status — подключён, вопрос — ответ, проверка — оценка
const askMock = (page, { sent = [], grade = null } = {}) => page.route('**/api/ask', async (route) => {
  if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15}' });
  const b = route.request().postDataJSON();
  if (b.action === 'status') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"left":15,"credits":0}' });
  sent.push(b);
  if (b.action === 'grade') {
    await new Promise((r) => setTimeout(r, 400));
    const g = grade || ((crit) => crit.map((c) => ({ name: c.name, max: c.max, got: c.max, why: '' })));
    const crit = g(b.context.criteria);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ grade: { criteria: crit, points: crit.reduce((a, c) => a + c.got, 0), max: crit.reduce((a, c) => a + c.max, 0), comment: 'Отзыв.' }, left: 15, credits: 0 }) });
  }
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ answer: `Ответ про: ${(b.question || '').slice(0, 40)}`, left: 14, credits: 0, mode: b.mode }) });
});

// пункт владельца 29.11, вечер: «нейросеть работает только в самых обычных уроках — ни в „Словах“, ни в „Истории“»
test('«Спросить Инфлю»: на карточке шага и в ленте «Истории» — разговор о том, что на экране, без отметки «с подсказкой»', async ({ page }) => {
  await withTestFlag(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('ems-textbook-v1')) return;
    const at = Date.now() - 86400000;
    const ids = ['sc-i1', 'sc-i1b', 'sc-l1', 'sc-l2', 'sc-i2', 'sc-l3', 'sc-w', 'sc-l4', 'sc-l5', 'sc-l6'];
    localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: Object.fromEntries(ids.map((id) => [id, { at, runs: 1, best: 90 }])) } }));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const sent = [];
  await askMock(page, { sent });
  // «Знакомство»: первая карточка — шаг урока
  await startLesson(page, 'sc-i2');
  await expect(page.getByTestId('lesson-card')).toBeVisible();
  const open = page.getByTestId('ask-open');
  await expect(open).toHaveAttribute('data-mode', 'book');
  await open.click();
  const panel = page.getByTestId('ask-panel');
  await expect(panel).toHaveAttribute('data-mode', 'book');
  await panel.getByTestId('ask-chip').first().click();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toContainText('Ответ про');
  expect(sent[0]).toMatchObject({ mode: 'book' });
  expect(sent[0].context.text.length).toBeGreaterThan(30);
  await panel.getByTestId('ask-close').click();
  await page.getByTestId('lesson').getByRole('button', { name: 'Выйти из урока' }).click();
  const quit = page.getByRole('button', { name: 'Выйти', exact: true }); if (await quit.isVisible().catch(() => false)) await quit.click();
  await expect(page.getByTestId('lesson')).toHaveCount(0);
  // «История» — лента героев: разговор открывается и здесь
  await startLesson(page, 'sc-s1');
  await page.getByTestId('ask-open').click();
  await expect(page.getByTestId('ask-panel')).toBeVisible();
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю» в «Чтении»: Инфля в шапке открывает разговор о цитате; полоса вида урока не липнет к шапке', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('ems-textbook-v1')) return;
    const at = Date.now() - 86400000;
    const ids = ['sc-i1', 'sc-i1b', 'sc-l1', 'sc-l2', 'sc-i2', 'sc-l3', 'sc-w', 'sc-l4', 'sc-l5'];
    localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: Object.fromEntries(ids.map((id) => [id, { at, runs: 1, best: 90 }])) } }));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const sent = [];
  await askMock(page, { sent });
  const card = page.locator('[data-testid=path-extra][data-id="read-choice"]');
  await card.scrollIntoViewIfNeeded(); await card.click();
  await page.getByTestId('extra-sheet').getByTestId('extra-start').click();
  const reading = page.getByTestId('reading');
  await expect(reading).toBeVisible();
  // вид урока — не внутри липкой шапки
  await expect(reading.getByTestId('special-head').getByTestId('special-label')).toHaveCount(0);
  await expect(reading.getByTestId('special-label')).toBeVisible();
  await reading.getByTestId('ask-open').click();
  const panel = page.getByTestId('ask-panel');
  await expect(panel).toHaveAttribute('data-mode', 'before');
  await panel.getByTestId('ask-chip').first().click();
  await expect(panel.locator('[data-testid=ask-msg][data-role=assistant]')).toBeVisible();
  expect(sent[0].context.prompt).toContain('Цитата:');
  expect(errors).toEqual([]);
});

test('«Спросить Инфлю»: начали писать — готовые вопросы исчезают; под ответом — «Проще», «Пример», «Копировать»', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const sent = [];
  await askMock(page, { sent });
  await startLesson(page, 'sc-l1');
  await page.getByTestId('ask-open').click();
  const panel = page.getByTestId('ask-panel');
  await expect(panel.getByTestId('ask-chip').first()).toBeVisible();
  await panel.getByTestId('ask-input').fill('Мой вопрос');
  await expect(panel.getByTestId('ask-chip')).toHaveCount(0);
  await panel.getByTestId('ask-input').press('Enter');
  await expect(panel.getByTestId('ask-actions')).toBeVisible();
  await expect(panel.getByTestId('ask-chip')).toHaveCount(0);
  await panel.getByTestId('ask-simpler').click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1].question).toContain('проще');
  await expect(panel.getByTestId('ask-copy').first()).toBeVisible();
  expect(errors).toEqual([]);
});

// голос (пункт владельца 29.11, вечер): слушаем, сколько говорят, паузы не останавливают; «Готово» — закончить
test('голосовой ввод: полоса «Слушаю» с тем, что слышно; пауза не останавливает запись; «Готово» — стоп, текст в поле', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  await page.addInitScript(() => {
    // распознавание речи браузера подменено: фразы «говорятся» вызовом window.__say, сеанс браузер «закрывает» __pause
    class FakeRec {
      constructor() { window.__rec = this; window.__recStarts = (window.__recStarts || 0) + 1; }
      start() { this.on = true; }
      stop() { this.on = false; setTimeout(() => this.onend && this.onend(), 0); }
      abort() { this.on = false; }
    }
    window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
    const ev = (t, fin) => ({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: fin })] });
    window.__say = (t, fin = true) => window.__rec.onresult(ev(t, fin));
    window.__pause = () => window.__rec.onend();
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await askMock(page);
  await startLesson(page, 'sc-l1');
  await page.getByTestId('ask-open').click();
  const panel = page.getByTestId('ask-panel');
  await panel.getByTestId('ask-voice').click();
  const bar = page.getByTestId('ask-voice-bar');
  await expect(bar).toContainText('Слушаю');
  await expect(page.getByTestId('ask-voice-clock')).toHaveText(/^0:0\d$/);
  // что слышно — в самом разговоре, слово за словом; в полосе второго текста нет (жалоба 01.12)
  await page.evaluate(() => window.__say('почему угол', false));
  await expect(panel.getByTestId('ask-live-text')).toContainText('почему угол');
  await expect(page.getByTestId('ask-voice-heard')).toHaveCount(0);
  await page.evaluate(() => window.__say('почему угол ограничен'));
  await expect(panel.getByTestId('ask-live-text')).toHaveCount(0);
  // браузер сам закрыл сеанс (пауза) — запись идёт дальше: новый сеанс, полоса на месте
  await page.evaluate(() => window.__pause());
  await expect(bar).toBeVisible();
  expect(await page.evaluate(() => window.__recStarts)).toBe(2);
  await page.evaluate(() => window.__say('и что он теряет'));
  await page.getByTestId('ask-voice-done').click();
  await expect(bar).toHaveCount(0);
  await expect(panel.getByTestId('ask-input')).toHaveValue('Почему угол ограничен и что он теряет');
  expect(errors).toEqual([]);
});

// «Сообщить об ошибке» голосом (пункт владельца 30.11, п. 11; жалоба 01.12: «уходит в троеточие, текст и в комментарии, и
// внизу»): слышно — под полем, слово за словом; фраза готова — в поле, строка под ним пустеет; в полосе — только «Слушаю» и время
test('сообщить об ошибке голосом: что слышно — под полем, готовая фраза — в поле, внизу текст не дублируется', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  await page.addInitScript(() => {
    class FakeRec { constructor() { window.__rec = this; } start() { this.on = true; } stop() { this.on = false; setTimeout(() => this.onend && this.onend(), 0); } abort() { this.on = false; } }
    window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
    const ev = (t, fin) => ({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: fin })] });
    window.__say = (t, fin = true) => window.__rec.onresult(ev(t, fin));
  });
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await askMock(page);
  await startLesson(page, 'sc-l1');
  await page.getByTestId('report-flag').first().click();
  await page.getByTestId('report-voice').click();
  await expect(page.getByTestId('report-comment')).toHaveClass(/rp-on/);
  await page.evaluate(() => window.__say('в ответе ошибка', false));
  await expect(page.getByTestId('report-live')).toContainText('в ответе ошибка');
  await expect(page.getByTestId('report-voice-bar')).toContainText('Текст появляется в поле');
  await expect(page.getByTestId('report-voice-heard')).toHaveCount(0);
  await page.evaluate(() => window.__say('в ответе ошибка в расчёте'));
  await expect(page.getByTestId('report-comment')).toHaveValue('В ответе ошибка в расчёте');
  await expect(page.getByTestId('report-live')).not.toContainText('ошибка');
  await page.getByTestId('report-voice-done').click();
  await expect(page.getByTestId('report-live')).toHaveCount(0);
  await expect(page.getByTestId('report-comment')).not.toHaveClass(/rp-on/);
  expect(errors).toEqual([]);
});

// калькулятор, когда числа — в эфире или в вариантах (жалоба 30.11, tr-radio-ask: «Где калькулятор?»): «шампунь 400 мл за 240
// крон или 250 мл за 160», а среди вариантов — «Одинаково»
test('калькулятор — и когда числа в эфире и в вариантах, а не в самом вопросе', async ({ page }) => {
  await withTestFlag(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('inflatia:test-run', { detail: { lessonId: 'tr-radio', only: ['tr-radio-ask'] } })));
    await expect(page.getByTestId('ex')).toHaveAttribute('data-id', 'tr-radio-ask', { timeout: 1500 });
  }).toPass({ timeout: 15000 });
  await page.getByTestId('calc-open').click();
  await expect(page.getByTestId('calc-free')).toBeVisible();
  await page.getByTestId('calc-open').click();
  await expect(page.getByTestId('calc-free')).toHaveCount(0);
  expect(errors).toEqual([]);
});
