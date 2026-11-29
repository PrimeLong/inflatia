/* МОДЕЛЬ ПОМОЩНИКА «СПРОСИТЬ ИНФЛЮ» (api/ask.js). Любой сервис с API в формате OpenAI (POST …/chat/completions):
   агрегатор вроде Polza.ai, DeepSeek, Qwen, YandexGPT и другие (решение владельца 29.11: «другая нейросеть, универсальный»).

   Настройка — три переменные окружения (Vercel → Settings → Environment Variables):
     ASK_API_KEY — ключ сервиса, тип Sensitive. В исходниках, тестах, журнале и браузере его нет;
     ASK_API_URL — адрес API без /chat/completions, например https://polza.ai/api/v1 (только https);
     ASK_MODEL   — модель, как её называет сервис, например deepseek/deepseek-chat; можно несколько через запятую —
                   первая основная, остальные запасные.
   Нет любой из трёх — помощник выключен (askerOn() — false) и кнопки в уроке нет. ASK_MOCK=1 — заглушка для тестов и
   разработки: отвечает по тексту задания и в сеть не ходит.

   Сервис бывает занят (пункт владельца 29.11: «очень часто — задумалась слишком надолго»; в журнале — 429 от Polza:
   «превышен лимит запросов к провайдеру, выберите другую модель»): занята (429) — сразу следующая модель из списка, а у
   последней — ещё до двух повторов с паузой (сколько просит сервис в Retry-After, но не дольше 8 с); сбой у сервиса (5xx)
   или пустой ответ — повторы с паузой, потом следующая модель; нет ответа 25 с — следующая модель. Всё вместе — не дольше 50 с (функция
   Vercel живёт 60). Неверный ключ или кончились деньги (401, 402, 403) — сразу ошибка: другая модель не поможет. В журнал —
   вид ошибки, код, модель и начало текста ошибки сервиса; вопросов и ключа там нет.

   Модели Claude (Anthropic) не включаются ни напрямую, ни через посредника: правила Anthropic (Supported Regions Policy)
   не разрешают использование людям, которые находятся в России, а ученики Инфляции там (docs/mechanics.md). */
import { mockAnswer } from './ask-prompt.js';

export const askMock = () => process.env.ASK_MOCK === '1';
const env = (k) => String(process.env[k] || '').trim();
export const ASK_MAX_TOKENS = 500;
// проверка письменного: баллы и пояснение по каждому критерию и отзыв — в 500 токенов не помещались, и JSON обрывался
export const ASK_GRADE_TOKENS = 1400;
// «размышления» моделей, которые думают вслух (<think>…</think>), — не ответ
export const stripThink = (t) => String(t || '').replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').trim();
export const ASK_ATTEMPT_MS = 25000;
export const ASK_BUDGET_MS = 50000;
const RETRY_PAUSE = [1200, 2600];
// Claude — нельзя для учеников в России, в том числе через агрегатор (anthropic/claude-…)
export const blockedModel = (m) => /claude|anthropic/i.test(String(m || ''));
export const askConfig = () => {
  const url = env('ASK_API_URL').replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  const models = env('ASK_MODEL').split(',').map((m) => m.trim()).filter((m) => m && !blockedModel(m));
  return { key: env('ASK_API_KEY'), url, models };
};
export const askerOn = () => {
  if (askMock()) return true;
  const c = askConfig();
  return !!c.key && /^https:\/\/[^\s/]+/.test(c.url) && c.models.length > 0;
};

let doFetch = null;
let doSleep = (ms) => new Promise((r) => setTimeout(r, ms));
// тест подменяет запрос (setAskFetch) и паузы (setAskSleep) — сеть и ожидание в тестах не нужны
export const setAskFetch = (f) => { doFetch = f; };
export const setAskSleep = (f) => { doSleep = f || ((ms) => new Promise((r) => setTimeout(r, ms))); };

/* вид ошибки: busy — сервис занят (429), down — сбой у него или в сети, timeout — нет ответа, auth — ключ не принят,
   balance — кончились деньги, model — нет такой модели или запрос не принят */
const kindOf = (status) => (status === 429 ? 'busy' : status === 401 || status === 403 ? 'auth' : status === 402 ? 'balance'
  : status === 400 || status === 404 || status === 422 ? 'model' : 'down');
const askError = (kind, status, model, note) => Object.assign(new Error(`ask ${kind}`), { kind, status, model, note: String(note || '').replace(/\s+/g, ' ').slice(0, 160) });
const retryAfterMs = (r) => {
  const v = r && r.headers && typeof r.headers.get === 'function' ? r.headers.get('retry-after') : null;
  const s = Number(v);
  return Number.isFinite(s) && s >= 0 ? s * 1000 : null;
};
const errNote = async (r) => {
  try { const t = await r.text(); try { const j = JSON.parse(t); return (j.error && (j.error.message || j.error)) || j.message || t; } catch { return t; } } catch { return ''; }
};

// один запрос к одной модели → { text, refused } или исключение askError
async function once(c, model, system, messages, ms, maxTokens = ASK_MAX_TOKENS) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  let r;
  try {
    r = await (doFetch || fetch)(`${c.url}/chat/completions`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.key}` },
      body: JSON.stringify({ model, max_tokens: maxTokens, temperature: 0.4, messages: [{ role: 'system', content: system }, ...messages] }),
    });
    if (!r.ok) {
      const e = askError(kindOf(r.status), r.status, model, await errNote(r));
      e.wait = retryAfterMs(r);
      throw e;
    }
    const data = await r.json();
    if (data && data.error) throw askError('down', 200, model, data.error.message || data.error);
    const choice = (data && data.choices && data.choices[0]) || {};
    if (choice.finish_reason === 'content_filter') return { text: '', refused: true };
    const content = choice.message && choice.message.content;
    const text = stripThink(Array.isArray(content) ? content.map((p) => (p && p.text) || '').join('') : String(content || ''));
    // пустой ответ без фильтра — сбой у сервиса: попробуем ещё раз
    if (!text) throw askError('down', 200, model, 'empty answer');
    return { text, refused: false };
  } catch (err) {
    if (err && err.kind) throw err;
    if (err && err.name === 'AbortError') throw askError('timeout', 0, model, `no answer in ${ms} ms`);
    throw askError('down', 0, model, err && (err.cause && err.cause.code || err.message));
  } finally { clearTimeout(t); }
}

// → { text, refused, tries, model }; все попытки не удались — исключение askError последней попытки
/* accept(text) — ответ годится (проверка письменного: из него разбирается оценка); не годится — следующая модель, у
   последней — ещё одна попытка. maxTokens — предел ответа */
export async function askModel({ system, messages, ctx, mode, question, accept = null, maxTokens = ASK_MAX_TOKENS }) {
  if (askMock()) return { text: mockAnswer(ctx, mode, question), refused: false, tries: 1 };
  const c = askConfig();
  if (!c.models.length) throw askError('model', 0, '', 'no allowed model');
  const deadline = Date.now() + ASK_BUDGET_MS;
  let last = null; let tries = 0;
  for (const [mi, model] of c.models.entries()) {
    const more = mi < c.models.length - 1;
    for (let k = 0; k <= RETRY_PAUSE.length; k += 1) {
      const left = deadline - Date.now();
      if (left < 4000) throw last || askError('timeout', 0, model, 'no time left');
      tries += 1;
      try {
        const out = await once(c, model, system, messages, Math.min(ASK_ATTEMPT_MS, left - 1000), maxTokens);
        if (accept && !out.refused && !accept(out.text)) {
          // в журнал — только модель и длина ответа, не текст
          console.warn('ask answer not accepted:', model, out.text.length);
          throw askError(more ? 'model' : 'down', 200, model, 'unparsable answer');
        }
        return { ...out, tries, model };
      } catch (err) {
        last = err;
        if (err.kind === 'auth' || err.kind === 'balance') throw err;
        /* модель не та или долго молчала — сразу к следующей. Занята (429: «превышен лимит запросов к провайдеру — выберите
           другую модель») — тоже сразу к следующей, если она есть; у последней — пауза и ещё раз. Сбой — пауза и ещё раз */
        if (err.kind === 'model' || err.kind === 'timeout' || (err.kind === 'busy' && more) || k === RETRY_PAUSE.length) break;
        const pause = Math.min(8000, err.wait != null ? err.wait : RETRY_PAUSE[k], deadline - Date.now() - 5000);
        if (pause > 0) await doSleep(pause);
      }
    }
  }
  throw last;
}
