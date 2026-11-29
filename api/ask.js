/* «СПРОСИТЬ ИНФЛЮ» — помощник-нейросеть (пункты владельца 29.11; промпт и режимы — api/_lib/ask-prompt.js, модель —
   api/_lib/asker.js, экран — src/learn-ask.jsx).

   GET  /api/ask — { on, perDay }: подключён ли помощник (ASK_API_KEY, ASK_API_URL, ASK_MODEL — api/_lib/asker.js) и сколько
        бесплатных вопросов в день.
   POST /api/ask { token, mode, question, context, history } → { answer, left, credits, mode }:
        mode — before / after (задание урока), book (фрагмент учебника или книги), persona (разговор с автором из «Чтения»).
   POST /api/ask { token, action: 'grade', context, work } → { grade: { points, max, criteria, comment }, left, credits }:
        проверка письменного ответа по критериям задания (открытые задания урока и учебника, письменные ЕГЭ и ОГЭ).
   POST /api/ask { token, action: 'status' } → { on, perDay, left, credits }.
   POST /api/ask { token, action: 'buy', pack, at } → { credits }: пакет вопросов из лавки (src/learn/rewards.js, ASK_PACK).
        Монеты живут в прогрессе ученика на устройстве: сервер их не видит и верит лавке, поэтому покупок — не больше
        ASK_BUYS_PER_DAY в день, а одна покупка (at — её время) зачисляется один раз.

   Лимит (пункт владельца 29.11, п. 4: «конкретное ограничение запросов и их покупка в магазине»): ASK_FREE_PER_DAY бесплатных
   вопросов в сутки на аккаунт; кончились — тратятся купленные (баланс в api/_lib/store.js). Не больше ASK_PER_MINUTE в минуту.
   Вопрос без ответа (сбой модели) ни бесплатный предел, ни купленный баланс не тратит.

   Закрытый сайт: без пропуска или аккаунта — 403 (api/_lib/gate.js). Только из аккаунта (сессия): так у каждого свой лимит и
   ключ API не расходуют анонимно. Не подключён — 503 { off: true }. Текст вопросов и ответов сервер не хранит и в журнал не
   пишет: в журнале — только вид ошибки. */
import { gateGuard } from './_lib/gate.js';
import { userBySession } from './_lib/accounts.js';
import { hit, unhit, balanceGet, balanceAdd, balanceTake } from './_lib/store.js';
import { isRude } from '../src/lib/moderation.js';
import { askerOn, askModel } from './_lib/asker.js';
import { ASK_MODES, askSystem, gradeSystem, parseGrade, cleanContext, cleanHistory, cleanQuestion, cleanWork } from './_lib/ask-prompt.js';

export const ASK_FREE_PER_DAY = 15;
// прежнее имя — его читают экран и тесты
export const ASK_PER_DAY = ASK_FREE_PER_DAY;
export const ASK_PER_MINUTE = 6;
export const ASK_PACKS = { 10: 10 };
export const ASK_BUYS_PER_DAY = 5;
// что видит ученик, если нейросеть не ответила (вид ошибки — api/_lib/asker.js)
export const MODEL_ERRORS = {
  busy: 'Нейросеть сейчас перегружена — попробуйте через минуту',
  timeout: 'Инфля задумалась слишком надолго — попробуйте ещё раз',
  down: 'Не получилось связаться с нейросетью — попробуйте ещё раз',
  auth: 'Помощник временно недоступен — владелец уже может это поправить',
  balance: 'Помощник временно недоступен — владелец уже может это поправить',
  model: 'Помощник временно недоступен — владелец уже может это поправить',
};
const dayKey = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const freeKey = (login) => `ask:${login}:${dayKey()}`;
const credKey = (login) => `askcred:${login}`;

/* списать один вопрос: сначала бесплатный, потом купленный. Возвращает, чем заплачено ('free' | 'credit'), или null —
   платить нечем. refund — вернуть списанное, если модель не ответила */
async function charge(login) {
  const used = await hit(freeKey(login), 86400 + 3600);
  if (used <= ASK_FREE_PER_DAY) return { by: 'free', left: ASK_FREE_PER_DAY - used };
  await unhit(freeKey(login)).catch(() => {});
  if (await balanceTake(credKey(login))) return { by: 'credit', left: 0 };
  return null;
}
async function refund(login, paid) {
  if (!paid) return;
  if (paid.by === 'free') await unhit(freeKey(login)).catch(() => {});
  else await balanceAdd(credKey(login), 1).catch(() => {});
}
async function freeLeft(login) {
  // счётчик бесплатных — тот же ключ: подглядеть, не увеличив (hit + unhit)
  const n = await hit(freeKey(login), 86400 + 3600); await unhit(freeKey(login)).catch(() => {});
  return Math.max(0, ASK_FREE_PER_DAY - (n - 1));
}

async function handleRequest(req, res) {
  if (req.method === 'GET') return res.status(200).json({ on: askerOn(), perDay: ASK_FREE_PER_DAY });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Только GET и POST' });
  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch { return res.status(400).json({ error: 'Неверный запрос' }); }
  const user = await userBySession(body.token).catch(() => null);
  if (!user) return res.status(401).json({ error: 'Спросить Инфлю можно из аккаунта — войдите в профиль' });
  const login = user.login;

  if (body.action === 'status') {
    return res.status(200).json({ on: askerOn(), perDay: ASK_FREE_PER_DAY, left: await freeLeft(login), credits: await balanceGet(credKey(login)) });
  }
  if (body.action === 'buy') {
    const n = ASK_PACKS[Number(body.pack)];
    if (!n) return res.status(400).json({ error: 'Такого пакета нет' });
    const at = Math.round(Number(body.at) || 0);
    if (!at) return res.status(400).json({ error: 'Неверный запрос' });
    // одна покупка — одно зачисление (повтор запроса после обрыва связи не удвоит)
    if (await hit(`askbuyid:${login}:${at}`, 7 * 86400) > 1) return res.status(200).json({ credits: await balanceGet(credKey(login)), again: true });
    if (await hit(`askbuy:${login}:${dayKey()}`, 86400 + 3600) > ASK_BUYS_PER_DAY) {
      return res.status(429).json({ error: `Покупать вопросы можно до ${ASK_BUYS_PER_DAY} раз в день` });
    }
    return res.status(200).json({ credits: await balanceAdd(credKey(login), n) });
  }

  if (!askerOn()) return res.status(503).json({ error: 'Помощник пока не подключён', off: true });
  const grading = body.action === 'grade';
  const mode = grading ? 'grade' : ASK_MODES.includes(body.mode) ? body.mode : 'before';
  const ctx = cleanContext(body.context);
  let messages;
  if (grading) {
    const work = cleanWork(body.work);
    if (!work) return res.status(400).json({ error: 'Напишите ответ' });
    if (!ctx.prompt || !ctx.criteria.length) return res.status(400).json({ error: 'Неверный запрос' });
    messages = [{ role: 'user', content: `Ответ ученика:\n${work}` }];
  } else {
    const question = cleanQuestion(body.question);
    if (!question) return res.status(400).json({ error: 'Напишите вопрос' });
    if (isRude(question)) return res.status(400).json({ error: 'Давайте без грубых слов — Инфля так не отвечает' });
    messages = [...cleanHistory(body.history), { role: 'user', content: question }];
    // история должна начинаться с вопроса ученика — обрезанное начало без него модель не примет
    while (messages.length && messages[0].role !== 'user') messages.shift();
  }
  if (await hit(`askm:${login}`, 60) > ASK_PER_MINUTE) return res.status(429).json({ error: 'Слишком быстро — подождите минуту' });
  const paid = await charge(login);
  if (!paid) {
    return res.status(429).json({ error: `Бесплатные вопросы на сегодня закончились: ${ASK_FREE_PER_DAY} в день. Ещё — в лавке, во вкладке «Полезное»`, left: 0, credits: 0, out: true });
  }
  let out;
  try {
    out = await askModel({ system: grading ? gradeSystem(ctx) : askSystem(ctx, mode), messages, ctx, mode, question: grading ? '' : messages[messages.length - 1].content });
  } catch (err) {
    // в журнал — вид, код, модель и начало ответа сервиса; ни вопроса, ни ключа
    console.error('ask model error:', err && err.kind, err && err.status, err && err.model, err && err.note);
    // без ответа вопрос не считается ни в бесплатный предел, ни в купленные
    await refund(login, paid);
    const kind = err && err.kind;
    return res.status(502).json({ error: MODEL_ERRORS[kind] || MODEL_ERRORS.down, kind: kind || 'down' });
  }
  if (out.tries > 1) console.warn('ask answered after retries:', out.tries, out.model);
  const credits = await balanceGet(credKey(login)).catch(() => 0);
  const left = paid.by === 'free' ? paid.left : 0;
  if (grading) {
    const grade = parseGrade(out.text, ctx);
    if (!grade) { await refund(login, paid); return res.status(502).json({ error: 'Не получилось проверить ответ — попробуйте ещё раз', kind: 'down' }); }
    return res.status(200).json({ grade, left, credits });
  }
  const answer = out.refused || !out.text
    ? 'Об этом я лучше промолчу. Давайте вернёмся к заданию — спросите про условие или про идею урока.'
    : out.text;
  return res.status(200).json({ answer, left, credits, mode });
}

export default async function handler(req, res) {
  try {
    // закрытый сайт: без пропуска или аккаунта — 403 (api/_lib/gate.js)
    if (!(await gateGuard(req, res))) return undefined;
    return await handleRequest(req, res);
  } catch (err) {
    console.error('ask handler error:', err && (err.name || 'error'));
    return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
}
