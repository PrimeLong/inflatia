// «ЕГЭ и ОГЭ» (src/learn-exam.jsx; пункт владельца 29.11, п. 8): часть 1 — задания экзамена из пройденных уроков, часть 2 —
// письменные задания по образцу экзамена, проверка — Инфля по критериям. Сервер подменён: в сеть не ходим.
import { test, expect } from '@playwright/test';
import { openApp, openTasks, installHooks, playLesson, withTestFlag } from './helpers.js';

installHooks();

const SC = ['sc-i1', 'sc-i1b', 'sc-l1', 'sc-l2', 'sc-i2', 'sc-l3', 'sc-w', 'sc-l4', 'sc-l5', 'sc-l6', 'sc-s1', 'sc-radio', 'sc-g', 'sc-rev', 'sc-sum'];
const seed = (page, ids = SC) => page.addInitScript((list) => {
  if (localStorage.getItem('ems-textbook-v1')) return;
  const at = Date.now() - 86400000;
  localStorage.setItem('ems-textbook-v1', JSON.stringify({ learn: { lessons: Object.fromEntries(list.map((id) => [id, { at, runs: 1, best: 90 }])) } }));
}, ids);
const openExam = async (page) => {
  await openTasks(page);
  await page.getByTestId('practice-ege').click();
  await expect(page.getByTestId('exam-prep')).toBeVisible();
};

test('«ЕГЭ и ОГЭ»: часть 1 — тренировка из заданий экзамена пройденных уроков, оценка как на экзамене', async ({ page }) => {
  await withTestFlag(page);
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await openExam(page);
  const part1 = page.getByTestId('exam-part1');
  // пройден юнит «Выбор»: из ЕГЭ — задание 5
  expect(Number(await part1.getAttribute('data-n'))).toBeGreaterThanOrEqual(1);
  await part1.getByTestId('exam-drill').click();
  const lesson = page.getByTestId('lesson');
  await expect(lesson).toHaveAttribute('data-mode', 'exam');
  await expect(page.getByTestId('ex')).toHaveAttribute('data-kind', 'exam');
  await expect(lesson).toContainText('ЕГЭ: часть 1');
  await playLesson(page);
  await expect(page.getByTestId('lesson-result')).toBeVisible();
  expect(errors).toEqual([]);
});

test('«ЕГЭ и ОГЭ»: ничего не пройдено — часть 1 закрыта, письменные задания открыты с пометкой «тема впереди»', async ({ page }) => {
  await seed(page, ['sc-i1']);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await openExam(page);
  await expect(page.getByTestId('exam-drill')).toBeDisabled();
  await expect(page.getByTestId('exam-drill')).toContainText('Откроется после уроков');
  const groups = page.getByTestId('exam-group');
  await expect(groups).toHaveCount(5);
  expect(await groups.evaluateAll((els) => els.map((e) => e.dataset.no))).toEqual(['19', '21', '22', '24', '25']);
  await expect(page.locator('[data-testid=exam-write][data-id="ege21-coffee"]')).toContainText('тема впереди');
  // ОГЭ: задание 1 и таблица опроса — 12
  await page.locator('[data-testid=exam-test][data-v="ОГЭ"]').click();
  expect(await groups.evaluateAll((els) => els.map((e) => e.dataset.no))).toEqual(['1', '12']);
  expect(errors).toEqual([]);
});

test('«ЕГЭ и ОГЭ»: письменное задание 21 — график, ответ, Инфля ставит баллы по критериям; лучший результат в списке', async ({ page }) => {
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  const sent = [];
  await page.route('**/api/ask', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"perDay":15}' });
    const b = route.request().postDataJSON();
    if (b.action === 'status') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":true,"free":15,"perDay":15,"left":15,"credits":0}' });
    sent.push(b);
    await new Promise((r) => setTimeout(r, 300));
    const crit = b.context.criteria.map((c, i) => ({ name: c.name, max: c.max, got: i < 2 ? c.max : 0, why: i === 2 ? 'Не сказано, что субсидия увеличит предложение.' : '' }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ grade: { points: 2, max: 3, criteria: crit, comment: 'Цена и фактор — верно; ответьте и на третий вопрос.' }, left: 14, credits: 0 }) });
  });
  await openExam(page);
  await page.locator('[data-testid=exam-write][data-id="ege21-coffee"]').click();
  const task = page.getByTestId('exam-task');
  await expect(task).toHaveAttribute('data-no', '21');
  await expect(task.getByTestId('exam-label')).toContainText('ЕГЭ · задание 21');
  await expect(task.getByTestId('exam-label')).toContainText('3 балла');
  await expect(task.getByTestId('exam-graph')).toHaveAttribute('data-shift', 'S-');
  await expect(task.getByTestId('exam-send')).toBeDisabled();
  await task.getByTestId('exam-answer').fill('1) Цена выросла. 2) Подорожало кофейное зерно — издержки выросли, предложение сократилось.');
  await task.getByTestId('exam-send').click();
  const grade = task.getByTestId('exam-grade');
  await expect(grade).toHaveAttribute('data-phase', 'done');
  await expect(grade.getByTestId('grade-score')).toContainText('2');
  await expect(grade.getByTestId('grade-comment')).toContainText('третий вопрос');
  await expect(task.getByTestId('exam-criteria')).toContainText('субсидиях');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ action: 'grade', context: { test: 'ЕГЭ', no: '21' } });
  expect(sent[0].context.criteria.map((c) => c.max)).toEqual([1, 1, 1]);
  expect(sent[0].context.prompt).toContain('Как изменилась равновесная цена');
  // образец — под спойлером; «назад» — к списку, там лучший результат
  await task.getByTestId('exam-sample').locator('summary').click();
  await expect(task.getByTestId('exam-sample')).toContainText('Равновесная цена выросла');
  await page.getByRole('button', { name: 'Назад, к заданиям экзамена' }).click();
  await expect(page.locator('[data-testid=exam-write][data-id="ege21-coffee"]').getByTestId('exam-best')).toHaveText('2/3');
  expect(errors).toEqual([]);
});

test('«ЕГЭ и ОГЭ»: помощник не подключён — после ответа критерии и открытый образец; ОГЭ 12 — таблица опроса', async ({ page }) => {
  await seed(page);
  const { errors } = await openApp(page, '/', '{}', { tab: 'path' });
  await page.route('**/api/ask', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"on":false,"perDay":15}' }));
  await openExam(page);
  await page.locator('[data-testid=exam-test][data-v="ОГЭ"]').click();
  await page.locator('[data-testid=exam-write][data-id="oge12-savings"]').click();
  const task = page.getByTestId('exam-task');
  await expect(task.getByTestId('exam-table')).toContainText('На вкладе в банке');
  await expect(task.getByTestId('exam-label')).toContainText('ОГЭ · задание 12');
  await expect(task.getByTestId('exam-send')).toContainText('сверить с образцом');
  await task.getByTestId('exam-answer').fill('Сходство: обе группы держат деньги на вкладе. Различие: молодые чаще вкладывают в ценные бумаги.');
  await task.getByTestId('exam-send').click();
  await expect(task.getByTestId('exam-grade')).toHaveCount(0);
  await expect(task.getByTestId('exam-sample')).toHaveAttribute('open', '');
  await expect(task.getByTestId('exam-criteria')).toContainText('Сходство');
  await task.getByTestId('exam-again').click();
  await expect(task.getByTestId('exam-answer')).toBeVisible();
  expect(errors).toEqual([]);
});
