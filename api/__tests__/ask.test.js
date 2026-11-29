/* «СПРОСИТЬ ИНФЛЮ» (api/ask.js; пункт владельца 29.11). Сеть не нужна: модель — подменённый клиент (setAskClient) или
   заглушка ASK_MOCK. Ключа API в тестах нет — помощник «включается» синтетическим значением переменной. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import accountHandler from '../account.js';
import askHandler, { ASK_PER_DAY, ASK_PER_MINUTE } from '../ask.js';
import { setAskClient } from '../_lib/asker.js';
import { askSystem, cleanContext, cleanHistory, mockAnswer } from '../_lib/ask-prompt.js';

let ipN = 0;
const call = (handler, { method = 'POST', body = null } = {}) => new Promise((resolve) => {
  const headers = {};
  const res = {
    code: 200,
    setHeader(k, v) { headers[k.toLowerCase()] = v; }, getHeader(k) { return headers[k.toLowerCase()]; },
    status(c) { this.code = c; return this; }, json(d) { resolve({ status: this.code, data: d }); return this; },
  };
  handler({ method, query: {}, body, headers: { 'x-forwarded-for': `10.7.0.${ipN++}` } }, res);
});
let n = 0;
const session = async () => {
  const login = `ask${Date.now().toString(36).slice(-4)}${n++}`;
  const r = await call(accountHandler, { body: { action: 'register', consentPage: true, consentPd: true, birthYear: 1990, login, password: 'secret12', name: 'Тест', playerId: `dev-${login}` } });
  return r.data.token;
};
const CTX = { kind: 'choice', unit: 'Спрос и предложение', lesson: 'Практика', prompt: 'Клубники стало меньше. Что будет с ценой?', options: ['Вырастет', 'Упадёт'], correct: 'Вырастет', explain: 'Нехватка — цена растёт.' };

const saved = {};
beforeEach(() => { saved.key = process.env.ANTHROPIC_API_KEY; saved.mock = process.env.ASK_MOCK; delete process.env.ASK_MOCK; process.env.ANTHROPIC_API_KEY = 'synthetic-not-a-key'; });
afterEach(() => {
  setAskClient(null);
  if (saved.key == null) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = saved.key;
  if (saved.mock == null) delete process.env.ASK_MOCK; else process.env.ASK_MOCK = saved.mock;
});
// подменённая модель: запоминает запрос, отвечает заданным
const fake = (reply = { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Подумайте, чего стало меньше.' }] }) => {
  const seen = [];
  setAskClient({ beta: { messages: { create: async (p) => { seen.push(p); return reply; } } } });
  return seen;
};

describe('спросить Инфлю: доступ', () => {
  it('GET говорит, подключён ли помощник; без ключа — выключен', async () => {
    expect((await call(askHandler, { method: 'GET' })).data).toEqual({ on: true, perDay: ASK_PER_DAY });
    delete process.env.ANTHROPIC_API_KEY;
    expect((await call(askHandler, { method: 'GET' })).data.on).toBe(false);
  });
  it('только из аккаунта; без ключа — 503 «не подключён»', async () => {
    fake();
    const anon = await call(askHandler, { body: { question: 'Что такое цена?', context: CTX } });
    expect(anon.status).toBe(401);
    const token = await session();
    delete process.env.ANTHROPIC_API_KEY;
    const off = await call(askHandler, { body: { token, question: 'Что такое цена?', context: CTX } });
    expect(off.status).toBe(503);
    expect(off.data.off).toBe(true);
  });
  it('пустой и грубый вопрос не уходят модели', async () => {
    const seen = fake();
    const token = await session();
    expect((await call(askHandler, { body: { token, question: '   ', context: CTX } })).status).toBe(400);
    expect(seen).toHaveLength(0);
  });
  it('не больше ASK_PER_MINUTE вопросов в минуту', async () => {
    fake();
    const token = await session();
    for (let k = 0; k < ASK_PER_MINUTE; k += 1) expect((await call(askHandler, { body: { token, question: `Вопрос ${k}`, context: CTX } })).status).toBe(200);
    const r = await call(askHandler, { body: { token, question: 'Ещё', context: CTX } });
    expect(r.status).toBe(429);
  });
});

describe('спросить Инфлю: что уходит модели', () => {
  it('Claude Opus 5.5, короткий ответ, запасной путь при отказе; задание — в системном промпте', async () => {
    const seen = fake();
    const token = await session();
    const r = await call(askHandler, { body: { token, mode: 'before', question: 'Какой ответ?', context: CTX } });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ answer: 'Подумайте, чего стало меньше.', left: ASK_PER_DAY - 1, mode: 'before' });
    const p = seen[0];
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.fallbacks).toBe('default');
    expect(p.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(p.output_config).toEqual({ effort: 'low' });
    expect(p.thinking).toBeUndefined();
    expect(p.system).toContain('Клубники стало меньше');
    expect(p.system).toContain('Нельзя: называть правильный ответ');
    expect(p.messages).toEqual([{ role: 'user', content: 'Какой ответ?' }]);
  });
  it('после ответа — свой режим и ответ ученика; история — по очереди, с вопроса ученика', async () => {
    const seen = fake();
    const token = await session();
    const history = [{ role: 'assistant', text: 'лишнее начало' }, { role: 'user', text: 'Почему?' }, { role: 'assistant', text: 'Потому что…' }];
    await call(askHandler, { body: { token, mode: 'after', question: 'А если бы клубники стало больше?', context: { ...CTX, answer: 'Упадёт', ok: false }, history } });
    const p = seen[0];
    expect(p.system).toContain('режим «после ответа»');
    expect(p.system).toContain('Ответ ученика: Упадёт (неверно)');
    expect(p.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  });
  it('отказ модели — спокойная фраза, а не ошибка; сбой — 502', async () => {
    fake({ stop_reason: 'refusal', content: [] });
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Вопрос', context: CTX } });
    expect(r.status).toBe(200);
    expect(r.data.answer).toMatch(/вернёмся к заданию/);
    setAskClient({ beta: { messages: { create: async () => { throw Object.assign(new Error('boom'), { status: 529 }); } } } });
    expect((await call(askHandler, { body: { token, question: 'Вопрос 2', context: CTX } })).status).toBe(502);
  });
});

describe('спросить Инфлю: промпт и заглушка', () => {
  it('до ответа ученика его ответ в промпт не попадает; поля обрезаны по длине', () => {
    const s = askSystem({ ...CTX, answer: 'Упадёт', ok: false }, 'before');
    expect(s).not.toContain('Ответ ученика');
    const c = cleanContext({ prompt: 'а'.repeat(5000), options: Array.from({ length: 20 }, (_, k) => `вариант ${k}`), extra: 'x' });
    expect(c.prompt).toHaveLength(1500);
    expect(c.options).toHaveLength(8);
    expect(c).not.toHaveProperty('extra');
    expect(cleanHistory(Array.from({ length: 20 }, (_, k) => ({ role: k % 2 ? 'assistant' : 'user', text: `r${k}` })))).toHaveLength(8);
  });
  it('заглушка: до ответа не называет ответ, после — называет', () => {
    expect(mockAnswer(CTX, 'before', 'Какой ответ?')).not.toContain('Правильный ответ');
    expect(mockAnswer({ ...CTX, ok: false }, 'after', 'Почему?')).toContain('Правильный ответ: Вырастет');
  });
});
