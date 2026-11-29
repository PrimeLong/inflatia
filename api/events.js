/* АНАЛИТИКА БЕЗ ПЕРСОНАЛЬНЫХ ДАННЫХ: сколько человек дошло до каждого шага воронки и какие
   упражнения труднее всего. Принимает { event, lesson?, exercise?, ok?, ms? } и только
   увеличивает счётчики в Redis: событие за день и «верно с первой попытки / всего» по
   упражнению. Ни логина, ни сессии, ни IP-адреса здесь нет — ни в ключах, ни в значениях
   (заголовки запроса не читаются вовсе).

   Отчёт видят только владельцы — OWNER_LOGINS, как сообщения об ошибках (api/reports.js): воронка
   за 30 дней с конверсией шагов (только разовые события: первый урок — first_lesson_*), активность и
   точность по дням, сводка за неделю против прошлой, открытия разделов, уроки (начали, дошли до конца,
   сколько минут) и самые трудные упражнения, новые сообщения об ошибках по причинам. */
import { gateGuard } from './_lib/gate.js';
import { bumpCounters, addCounters, readCounters, addToSet, setMembers, getReports, hasKv } from './_lib/store.js';
import { userBySession } from './_lib/accounts.js';
import { isOwner } from './reports.js';

/* шаги воронки — в том порядке, в каком их проходит ученик; каждый шаг — разовое событие, не больше раза с
   устройства (docs/mechanics.md, «Аналитика»), поэтому шаги сравнимы между собой */
export const FUNNEL = ['welcome_view', 'welcome_start', 'goal_done', 'first_lesson_start', 'first_lesson_done', 'register_done', 'return_d1', 'return_d7'];
// активность — на каждый урок и каждый ответ; в воронку не входит
// lesson_quit — вышли из урока, не дойдя до конца; step — номер шага (задания), на котором вышли
export const ACTIVITY = ['lesson_start', 'lesson_done', 'lesson_quit', 'ex_first_try_ok', 'ex_first_try_fail'];
// открытия разделов — не чаще раза в день с устройства
/* и использование фич внутри разделов — той же формы (docs/roadmap-audit.md, раздел 1): положили в копилку, надели вещь,
   купили редкую вещь у ювелира, тронули окошко антистресса, забрали «Паутину» Хеллоуина */
export const FEATURES = ['world_open', 'textbook_open', 'shop_open', 'garden_open', 'league_open', 'tycoon_open', 'network_open',
  'piggy_put', 'wardrobe_wear', 'rare_buy', 'antistress_open', 'halloween_claim'];
// защита монет (docs/mechanics.md, «Защита монет»): предохранитель остановил повторную выплату — без логина и имени
// защита монет: предохранитель выплат и разовое списание монет дюпа (src/learn/audit.js)
export const SAFETY = ['coins_guard', 'coins_clawback'];
export const EVENTS = [...FUNNEL, ...ACTIVITY, ...FEATURES, ...SAFETY];
export const FUNNEL_LABEL = {
  welcome_view: 'Открыли приветствие', welcome_start: 'Нажали «Начать»', goal_done: 'Выбрали цель', first_lesson_start: 'Начали первый урок', first_lesson_done: 'Прошли первый урок',
  register_done: 'Создали аккаунт', return_d1: 'Вернулись на следующий день', return_d7: 'Вернулись через неделю',
};
export const FEATURE_LABEL = {
  world_open: 'Мир', textbook_open: 'Учебник', shop_open: 'Лавка', garden_open: 'Сад Инфли', league_open: 'Лиги', tycoon_open: 'Своё дело', network_open: 'Сетевая партия',
  piggy_put: 'Копилка: положили', wardrobe_wear: 'Гардероб: надели вещь', rare_buy: 'Ювелир: купили', antistress_open: 'Антистресс: пользовались', halloween_claim: 'Хеллоуин: забрали «Паутину»',
};
const ID_RE = /^[a-z0-9][a-z0-9_:.-]{0,79}$/i;
const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const lastDays = (n, now = Date.now()) => Array.from({ length: n }, (_, k) => today(now - k * 86400000));

// что из тела запроса пойдёт в счётчики; всё остальное отбрасывается
export function sanitizeEvent(body) {
  if (!body || typeof body !== 'object' || !EVENTS.includes(body.event)) return null;
  const out = { event: body.event };
  if (typeof body.lesson === 'string' && ID_RE.test(body.lesson)) out.lesson = body.lesson;
  if (typeof body.exercise === 'string' && ID_RE.test(body.exercise)) out.exercise = body.exercise;
  if (typeof body.ok === 'boolean') out.ok = body.ok;
  if (Number.isFinite(body.ms) && body.ms >= 0 && body.ms < 3600000) out.ms = Math.round(body.ms);
  // номер шага урока — только целое от 1 до 99: ничего, кроме места в уроке, в нём нет
  if (Number.isInteger(body.step) && body.step >= 1 && body.step <= 99) out.step = body.step;
  return out;
}
// какие счётчики увеличить
export function counterKeys(e, now = Date.now()) {
  const keys = [`day:${today(now)}:${e.event}`];
  if (e.exercise && (e.event === 'ex_first_try_ok' || e.event === 'ex_first_try_fail')) {
    keys.push(`exercise:${e.exercise}:total`);
    if (e.event === 'ex_first_try_ok') keys.push(`exercise:${e.exercise}:correct`);
  }
  // по уроку: сколько раз начали и сколько дошли до конца
  if (e.lesson && (e.event === 'lesson_start' || e.event === 'lesson_done')) keys.push(`lesson:${e.lesson}:${e.event === 'lesson_start' ? 'start' : 'done'}`);
  // вышли из урока: всего и на каком шаге
  if (e.lesson && e.event === 'lesson_quit') { keys.push(`lesson:${e.lesson}:quit`); if (e.step) keys.push(`lesson:${e.lesson}:quit:${e.step}`); }
  return keys;
}
// суммы: секунды пройденного урока — для «сколько минут занимает урок»
export const counterSums = (e) => (e.lesson && e.event === 'lesson_done' && e.ms ? [[`lesson:${e.lesson}:sec`, Math.round(e.ms / 1000)]] : []);

const sumDays = (c, days, ev) => days.reduce((a, d) => a + (c[`day:${d}:${ev}`] || 0), 0);
/* full — для выгрузки (пункт владельца 29.11, п. 12: «нужна возможность выгрузки аналитики»): все уроки и все упражнения
   с ответами (exercises), а не только 40 популярных уроков и 20 самых трудных. Только счётчики — без логинов и имён */
export const FULL_LIMIT = 5000;
export async function report(now = Date.now(), { full = false } = {}) {
  const days = lastDays(30, now);
  const dayKeys = days.flatMap((d) => EVENTS.map((ev) => `day:${d}:${ev}`));
  const c = await readCounters(dayKeys);
  const funnel = FUNNEL.map((ev) => ({ event: ev, label: FUNNEL_LABEL[ev], count: sumDays(c, days, ev) }));
  // по дням — от старых к свежим: активность и точность с первой попытки
  const daily = [...days].reverse().map((d) => ({ day: d, ...Object.fromEntries(EVENTS.map((ev) => [ev, c[`day:${d}:${ev}`] || 0])) }));
  // неделя против прошлой недели (обе — внутри 30 дней)
  const week = (from) => days.slice(from, from + 7);
  const stat = (ev) => ({ now: sumDays(c, week(0), ev), prev: sumDays(c, week(7), ev), today: sumDays(c, days.slice(0, 1), ev) });
  const acc = (ds) => { const ok = sumDays(c, ds, 'ex_first_try_ok'); const all = ok + sumDays(c, ds, 'ex_first_try_fail'); return all ? ok / all : null; };
  const totals = { lessons: stat('lesson_done'), starts: stat('lesson_start'), accounts: stat('register_done'), newcomers: stat('welcome_start'), coinsGuard: stat('coins_guard'), coinsClawback: stat('coins_clawback'), accuracy: { now: acc(week(0)), prev: acc(week(7)) } };
  // разделы: сколько устройств открывали за неделю (сумма по дням) против прошлой и за 30 дней
  const features = FEATURES.map((ev) => ({ event: ev, label: FEATURE_LABEL[ev], ...stat(ev), month: sumDays(c, days, ev) }));
  // уроки: начали, дошли до конца, сколько минут в среднем
  const lessonIds = await setMembers('lessons');
  const QUIT_STEPS = Array.from({ length: 20 }, (_, k) => k + 1);
  const lc = await readCounters(lessonIds.flatMap((id) => [`lesson:${id}:start`, `lesson:${id}:done`, `lesson:${id}:sec`, `lesson:${id}:quit`, ...QUIT_STEPS.map((n) => `lesson:${id}:quit:${n}`)]));
  const lessons = lessonIds.map((id) => {
    const start = lc[`lesson:${id}:start`] || 0; const done = lc[`lesson:${id}:done`] || 0; const sec = lc[`lesson:${id}:sec`] || 0;
    // где бросают: шаг, на котором выходили чаще всего (среди первых двадцати)
    const quit = lc[`lesson:${id}:quit`] || 0;
    const worst = QUIT_STEPS.map((n) => [n, lc[`lesson:${id}:quit:${n}`] || 0]).sort((a, b) => b[1] - a[1])[0];
    return { id, start, done, finish: start ? Math.min(1, done / start) : null, minutes: done ? sec / done / 60 : null, quit, quitStep: worst && worst[1] ? worst[0] : null, quitAtStep: worst ? worst[1] : 0 };
  }).filter((x) => x.start > 0).sort((a, b) => b.start - a.start).slice(0, full ? FULL_LIMIT : 40);
  // сообщения об ошибках: новые по причинам
  const fresh = (await getReports()).filter((r) => r.status !== 'done');
  const reports = { fresh: fresh.length, byReason: fresh.reduce((m, r) => ({ ...m, [r.reason]: (m[r.reason] || 0) + 1 }), {}) };
  const ids = await setMembers('exercises');
  const ex = await readCounters(ids.flatMap((id) => [`exercise:${id}:total`, `exercise:${id}:correct`]));
  const allEx = ids.map((id) => {
    const total = ex[`exercise:${id}:total`] || 0; const correct = ex[`exercise:${id}:correct`] || 0;
    return { id, total, correct, share: total ? correct / total : 1 };
  });
  const hardest = allEx.filter((x) => x.total >= 5).sort((a, b) => a.share - b.share || b.total - a.total).slice(0, 20);
  const out = { funnel, daily, totals, features, lessons, reports, hardest, days: 30 };
  if (full) out.exercises = allEx.filter((x) => x.total > 0).sort((a, b) => a.share - b.share || b.total - a.total).slice(0, FULL_LIMIT);
  return out;
}

async function handleRequest(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Только POST' });
  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); }
  catch { return res.status(400).json({ error: 'Некорректный JSON' }); }
  // отчёт — только владельцам, по сессии; события — без неё
  if (body && body.action === 'report') {
    const user = await userBySession(body.session);
    if (!isOwner(user)) return res.status(403).json({ error: 'Отчёт видят только владельцы' });
    return res.status(200).json({ ...(await report(Date.now(), { full: body.full === true })), storage: hasKv() ? 'kv' : 'memory' });
  }
  const e = sanitizeEvent(body);
  if (!e) return res.status(400).json({ error: 'Неизвестное событие' });
  await bumpCounters(counterKeys(e));
  const sums = counterSums(e);
  if (sums.length) await addCounters(sums);
  if (e.exercise && e.event.startsWith('ex_first_try')) await addToSet('exercises', e.exercise);
  if (e.lesson && (e.event === 'lesson_start' || e.event === 'lesson_done' || e.event === 'lesson_quit')) await addToSet('lessons', e.lesson);
  return res.status(200).json({ ok: true });
}

export default async function handler(req, res) {
  try {
    // закрытый сайт: без пропуска или аккаунта — 403 (api/_lib/gate.js)
    if (!(await gateGuard(req, res))) return undefined;
    return await handleRequest(req, res);
  } catch (err) {
    console.error('events handler error:', err);
    return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
}
