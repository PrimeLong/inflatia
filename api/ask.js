/* «СПРОСИТЬ ИНФЛЮ» — помощник в уроке (пункт владельца 29.11; промпт и режимы — api/_lib/ask-prompt.js, модель —
   api/_lib/asker.js, экран — src/learn-ask.jsx).

   GET  /api/ask — { on, perDay }: подключён ли помощник (ASK_API_KEY, ASK_API_URL, ASK_MODEL — api/_lib/asker.js) и сколько вопросов в день.
   POST /api/ask { token, mode: before|after, question, context, history } → { answer, left }.
     - закрытый сайт: без пропуска или аккаунта — 403 (api/_lib/gate.js);
     - только из аккаунта (сессия): так у каждого свой дневной лимит, и анонимно расходовать ключ нельзя;
     - не больше ASK_PER_DAY вопросов в сутки и ASK_PER_MINUTE в минуту на аккаунт;
     - не подключён — 503 { off: true }: экран так и пишет, что помощник ещё не подключён.
   Текст вопросов и ответов сервер не хранит и в журнал не пишет: в журнале — только вид ошибки. */
import { gateGuard } from './_lib/gate.js';
import { userBySession } from './_lib/accounts.js';
import { hit, unhit } from './_lib/store.js';
import { isRude } from '../src/lib/moderation.js';
import { askerOn, askModel } from './_lib/asker.js';
import { ASK_MODES, askSystem, cleanContext, cleanHistory, cleanQuestion } from './_lib/ask-prompt.js';

export const ASK_PER_DAY = 40;
export const ASK_PER_MINUTE = 6;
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

async function handleRequest(req, res) {
  if (req.method === 'GET') return res.status(200).json({ on: askerOn(), perDay: ASK_PER_DAY });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Только GET и POST' });
  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch { return res.status(400).json({ error: 'Неверный запрос' }); }
  const user = await userBySession(body.token).catch(() => null);
  if (!user) return res.status(401).json({ error: 'Спросить Инфлю можно из аккаунта — войдите в профиль' });
  if (!askerOn()) return res.status(503).json({ error: 'Помощник пока не подключён', off: true });
  const mode = ASK_MODES.includes(body.mode) ? body.mode : 'before';
  const question = cleanQuestion(body.question);
  if (!question) return res.status(400).json({ error: 'Напишите вопрос' });
  if (isRude(question)) return res.status(400).json({ error: 'Давайте без грубых слов — Инфля так не отвечает' });
  if (await hit(`askm:${user.login}`, 60) > ASK_PER_MINUTE) return res.status(429).json({ error: 'Слишком быстро — подождите минуту' });
  const dayHit = `ask:${user.login}:${dayKey()}`;
  const used = await hit(dayHit, 86400 + 3600);
  if (used > ASK_PER_DAY) return res.status(429).json({ error: `На сегодня вопросов достаточно: ${ASK_PER_DAY} в день. Завтра — снова`, left: 0 });
  const ctx = cleanContext(body.context);
  const messages = [...cleanHistory(body.history), { role: 'user', content: question }];
  // история должна начинаться с вопроса ученика — обрезанное начало без него модель не примет
  while (messages.length && messages[0].role !== 'user') messages.shift();
  let out;
  try {
    out = await askModel({ system: askSystem(ctx, mode), messages, ctx, mode, question });
  } catch (err) {
    // в журнал — вид, код, модель и начало ответа сервиса; ни вопроса, ни ключа
    console.error('ask model error:', err && err.kind, err && err.status, err && err.model, err && err.note);
    // без ответа вопрос не считается в дневной предел
    await unhit(dayHit).catch(() => {});
    const kind = err && err.kind;
    return res.status(502).json({ error: MODEL_ERRORS[kind] || MODEL_ERRORS.down, kind: kind || 'down' });
  }
  if (out.tries > 1) console.warn('ask answered after retries:', out.tries, out.model);
  const answer = out.refused || !out.text
    ? 'Об этом я лучше промолчу. Давайте вернёмся к заданию — спросите про условие или про идею урока.'
    : out.text;
  return res.status(200).json({ answer, left: Math.max(0, ASK_PER_DAY - used), mode });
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
