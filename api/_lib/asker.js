/* МОДЕЛЬ ПОМОЩНИКА «СПРОСИТЬ ИНФЛЮ» (api/ask.js). Запрос — через официальный SDK Claude (@anthropic-ai/sdk).

   ВАЖНО: для учеников в России ключ не задавать. Правила Anthropic (Supported Regions Policy) не разрешают использование
   людям, которые находятся в неподдерживаемой стране, а Россия в списке не значится; обходить посредниками и прокси
   нельзя. Другой провайдер — замена этого файла (askerOn, askModel); промпт, пределы и экран от провайдера не зависят
   (docs/mechanics.md, «„Спросить Инфлю“»).

   Ключ — только в переменной окружения ANTHROPIC_API_KEY (Vercel → Settings → Environment Variables, тип Sensitive): в
   исходниках, тестах и браузере его нет. Без ключа помощник выключен (askerOn() — false), кроме заглушки ASK_MOCK=1 для
   тестов и разработки — она отвечает по тексту задания и в сеть не ходит.

   Модель — ASK_MODEL, по умолчанию Claude Opus 5.5. Короткий ответ в чате — effort «low». На случай отказа модели по
   правилам безопасности включён серверный запасной путь (fallbacks: "default"): API сам перезапускает запрос на подходящей
   модели; если отказ остался — ученик видит спокойную фразу, а не ошибку. */
import Anthropic from '@anthropic-ai/sdk';
import { mockAnswer } from './ask-prompt.js';

export const askMock = () => process.env.ASK_MOCK === '1';
export const askerOn = () => askMock() || String(process.env.ANTHROPIC_API_KEY || '').length > 0;
export const askModelId = () => process.env.ASK_MODEL || 'claude-opus-5-5';
export const ASK_MAX_TOKENS = 2000;

let client = null;
// тест может подменить клиента (setAskClient) — сеть в тестах не нужна
export const setAskClient = (c) => { client = c; };
const getClient = () => { if (!client) client = new Anthropic(); return client; };

// → { text, refused }
export async function askModel({ system, messages, ctx, mode, question }) {
  if (askMock()) return { text: mockAnswer(ctx, mode, question), refused: false };
  const r = await getClient().beta.messages.create({
    model: askModelId(), max_tokens: ASK_MAX_TOKENS,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'low' },
    system, messages,
  });
  if (r.stop_reason === 'refusal') return { text: '', refused: true };
  const text = (r.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  return { text, refused: false };
}
