/* «СПРОСИТЬ ИНФЛЮ» (api/ask.js; пункты владельца 29.11). Сеть не нужна: запрос к модели — подменённый fetch (setAskFetch)
   или заглушка ASK_MOCK. Настоящего ключа в тестах нет — помощник «включается» синтетическими значениями переменных. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import accountHandler from '../account.js';
import askHandler, { ASK_PER_DAY, ASK_PER_MINUTE } from '../ask.js';
import { setAskFetch, askerOn } from '../_lib/asker.js';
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

const VARS = ['ASK_API_KEY', 'ASK_API_URL', 'ASK_MODEL', 'ASK_MOCK'];
const saved = {};
beforeEach(() => {
  VARS.forEach((k) => { saved[k] = process.env[k]; delete process.env[k]; });
  Object.assign(process.env, { ASK_API_KEY: 'synthetic-not-a-key', ASK_API_URL: 'https://llm.example.test/api/v1/', ASK_MODEL: 'deepseek/deepseek-chat' });
});
afterEach(() => {
  setAskFetch(null);
  VARS.forEach((k) => { if (saved[k] == null) delete process.env[k]; else process.env[k] = saved[k]; });
});
// подменённая модель: запоминает запрос (адрес, заголовки, тело), отвечает заданным
const okReply = (text = 'Подумайте, чего стало меньше.', finish = 'stop') => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { role: 'assistant', content: text }, finish_reason: finish }] }) });
const fake = (reply = okReply()) => {
  const seen = [];
  setAskFetch(async (url, init) => { seen.push({ url, headers: init.headers, body: JSON.parse(init.body) }); return typeof reply === 'function' ? reply() : reply; });
  return seen;
};

describe('спросить Инфлю: доступ', () => {
  it('GET говорит, подключён ли помощник; без ключа, адреса или модели — выключен', async () => {
    expect((await call(askHandler, { method: 'GET' })).data).toEqual({ on: true, perDay: ASK_PER_DAY });
    for (const k of ['ASK_API_KEY', 'ASK_API_URL', 'ASK_MODEL']) {
      const v = process.env[k]; delete process.env[k];
      expect((await call(askHandler, { method: 'GET' })).data.on).toBe(false);
      process.env[k] = v;
    }
    process.env.ASK_API_URL = 'http://llm.example.test/api/v1';
    expect(askerOn()).toBe(false);
  });
  it('модели Claude не включаются — ни напрямую, ни через агрегатор (правила Anthropic для России)', async () => {
    for (const m of ['anthropic/claude-sonnet-4-5', 'claude-opus-5-5', 'Anthropic/Claude-3']) {
      process.env.ASK_MODEL = m;
      expect(askerOn()).toBe(false);
    }
    const seen = fake();
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Что такое цена?', context: CTX } });
    expect(r.status).toBe(503);
    expect(seen).toHaveLength(0);
  });
  it('только из аккаунта; без ключа — 503 «не подключён»', async () => {
    fake();
    const anon = await call(askHandler, { body: { question: 'Что такое цена?', context: CTX } });
    expect(anon.status).toBe(401);
    const token = await session();
    delete process.env.ASK_API_KEY;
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
  it('формат OpenAI: адрес …/chat/completions, ключ в Bearer, модель из ASK_MODEL; задание — в системной реплике', async () => {
    const seen = fake();
    const token = await session();
    const r = await call(askHandler, { body: { token, mode: 'before', question: 'Какой ответ?', context: CTX } });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ answer: 'Подумайте, чего стало меньше.', left: ASK_PER_DAY - 1, mode: 'before' });
    const { url, headers, body } = seen[0];
    expect(url).toBe('https://llm.example.test/api/v1/chat/completions');
    expect(headers.Authorization).toBe('Bearer synthetic-not-a-key');
    expect(body.model).toBe('deepseek/deepseek-chat');
    expect(body.max_tokens).toBeGreaterThan(0);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[0].content).toContain('Клубники стало меньше');
    expect(body.messages[0].content).toContain('Нельзя: называть правильный ответ');
    expect(body.messages.slice(1)).toEqual([{ role: 'user', content: 'Какой ответ?' }]);
  });
  it('после ответа — свой режим и ответ ученика; история — по очереди, с вопроса ученика', async () => {
    const seen = fake();
    const token = await session();
    const history = [{ role: 'assistant', text: 'лишнее начало' }, { role: 'user', text: 'Почему?' }, { role: 'assistant', text: 'Потому что…' }];
    await call(askHandler, { body: { token, mode: 'after', question: 'А если бы клубники стало больше?', context: { ...CTX, answer: 'Упадёт', ok: false }, history } });
    const { body } = seen[0];
    expect(body.messages[0].content).toContain('режим «после ответа»');
    expect(body.messages[0].content).toContain('Ответ ученика: Упадёт (неверно)');
    expect(body.messages.slice(1).map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  });
  it('фильтр модели — спокойная фраза, а не ошибка; ответ не 2xx и обрыв сети — 502', async () => {
    fake(okReply('', 'content_filter'));
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Вопрос', context: CTX } });
    expect(r.status).toBe(200);
    expect(r.data.answer).toMatch(/вернёмся к заданию/);
    fake({ ok: false, status: 402, json: async () => ({ error: 'no credits' }) });
    expect((await call(askHandler, { body: { token, question: 'Вопрос 2', context: CTX } })).status).toBe(502);
    setAskFetch(async () => { throw new TypeError('fetch failed'); });
    expect((await call(askHandler, { body: { token, question: 'Вопрос 3', context: CTX } })).status).toBe(502);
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
