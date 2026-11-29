/* МОДЕЛЬ ПОМОЩНИКА «СПРОСИТЬ ИНФЛЮ» (api/ask.js). Любой сервис с API в формате OpenAI (POST …/chat/completions):
   агрегатор вроде Polza.ai, DeepSeek, Qwen, YandexGPT и другие (решение владельца 29.11: «другая нейросеть, универсальный»).

   Настройка — три переменные окружения (Vercel → Settings → Environment Variables):
     ASK_API_KEY — ключ сервиса, тип Sensitive. В исходниках, тестах, журнале и браузере его нет;
     ASK_API_URL — адрес API без /chat/completions, например https://polza.ai/api/v1 (только https);
     ASK_MODEL   — модель, как её называет сервис, например deepseek/deepseek-chat.
   Нет любой из трёх — помощник выключен (askerOn() — false) и кнопки в уроке нет. ASK_MOCK=1 — заглушка для тестов и
   разработки: отвечает по тексту задания и в сеть не ходит.

   Модели Claude (Anthropic) не включаются ни напрямую, ни через посредника: правила Anthropic (Supported Regions Policy)
   не разрешают использование людям, которые находятся в России, а ученики Инфляции там (docs/mechanics.md). */
import { mockAnswer } from './ask-prompt.js';

export const askMock = () => process.env.ASK_MOCK === '1';
const env = (k) => String(process.env[k] || '').trim();
export const ASK_MAX_TOKENS = 900;
export const ASK_TIMEOUT_MS = 45000;
// Claude — нельзя для учеников в России, в том числе через агрегатор (anthropic/claude-…)
export const blockedModel = (m) => /claude|anthropic/i.test(String(m || ''));
export const askConfig = () => {
  const url = env('ASK_API_URL').replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  return { key: env('ASK_API_KEY'), url, model: env('ASK_MODEL') };
};
export const askerOn = () => {
  if (askMock()) return true;
  const c = askConfig();
  return !!c.key && /^https:\/\/[^\s/]+/.test(c.url) && !!c.model && !blockedModel(c.model);
};

let doFetch = null;
// тест подменяет запрос (setAskFetch) — сеть в тестах не нужна
export const setAskFetch = (f) => { doFetch = f; };

// → { text, refused }; сбой сети или ответ не 2xx — исключение со status (api/ask.js отвечает 502)
export async function askModel({ system, messages, ctx, mode, question }) {
  if (askMock()) return { text: mockAnswer(ctx, mode, question), refused: false };
  const c = askConfig();
  if (blockedModel(c.model)) throw Object.assign(new Error('blocked model'), { status: 503 });
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ASK_TIMEOUT_MS);
  try {
    const r = await (doFetch || fetch)(`${c.url}/chat/completions`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.key}` },
      body: JSON.stringify({
        model: c.model, max_tokens: ASK_MAX_TOKENS, temperature: 0.4,
        messages: [{ role: 'system', content: system }, ...messages],
      }),
    });
    if (!r.ok) throw Object.assign(new Error('model http'), { status: r.status });
    const data = await r.json();
    const choice = (data && data.choices && data.choices[0]) || {};
    if (choice.finish_reason === 'content_filter') return { text: '', refused: true };
    const content = choice.message && choice.message.content;
    const text = (Array.isArray(content) ? content.map((p) => (p && p.text) || '').join('') : String(content || '')).trim();
    return { text, refused: false };
  } finally { clearTimeout(t); }
}
