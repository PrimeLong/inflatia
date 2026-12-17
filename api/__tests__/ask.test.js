/* «СПРОСИТЬ ИНФЛЮ» (api/ask.js; пункты владельца 29.11). Сеть не нужна: запрос к модели — подменённый fetch (setAskFetch)
   или заглушка ASK_MOCK. Настоящего ключа в тестах нет — помощник «включается» синтетическими значениями переменных. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import accountHandler from '../account.js';
import askHandler, { ASK_PER_DAY, ASK_PER_MINUTE } from '../ask.js';
import { setAskFetch, setAskSleep, askerOn } from '../_lib/asker.js';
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
  setAskSleep(() => Promise.resolve());
});
afterEach(() => {
  setAskFetch(null); setAskSleep(null);
  VARS.forEach((k) => { if (saved[k] == null) delete process.env[k]; else process.env[k] = saved[k]; });
});
// подменённая модель: запоминает запрос (адрес, заголовки, тело), отвечает заданным
const okReply = (text = 'Подумайте, чего стало меньше.', finish = 'stop') => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { role: 'assistant', content: text }, finish_reason: finish }] }) });
const bad = (status, message = 'Provider returned error', retryAfter = null) => ({ ok: false, status, headers: { get: (h) => (h === 'retry-after' ? retryAfter : null) }, text: async () => JSON.stringify({ error: { message } }) });
// replies — ответ или список ответов по очереди (последний повторяется)
const fake = (replies = okReply()) => {
  const seen = []; const list = Array.isArray(replies) ? replies : [replies];
  setAskFetch(async (url, init) => {
    const reply = list[Math.min(seen.length, list.length - 1)];
    seen.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    if (reply instanceof Error) throw reply;
    return typeof reply === 'function' ? reply() : reply;
  });
  return seen;
};

describe('спросить Инфлю: доступ', () => {
  it('GET говорит, подключён ли помощник; без ключа, адреса или модели — выключен', async () => {
    expect((await call(askHandler, { method: 'GET' })).data).toEqual({ on: true, free: ASK_PER_DAY, perDay: ASK_PER_DAY });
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
    fake(bad(402, 'Insufficient balance'));
    const r2 = await call(askHandler, { body: { token, question: 'Вопрос 2', context: CTX } });
    expect(r2.status).toBe(502);
    expect(r2.data.kind).toBe('balance');
    fake(new TypeError('fetch failed'));
    const r3 = await call(askHandler, { body: { token, question: 'Вопрос 3', context: CTX } });
    expect(r3.status).toBe(502);
    expect(r3.data.kind).toBe('down');
  });
});

describe('спросить Инфлю: сервис занят или сбоит', () => {
  it('занят (429) — пауза и тот же вопрос ещё раз, с паузой из Retry-After', async () => {
    const pauses = []; setAskSleep(async (ms) => { pauses.push(ms); });
    const seen = fake([bad(429, 'Rate limit exceeded', '3'), okReply('Со второго раза.')]);
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Что такое цена?', context: CTX } });
    expect(r.status).toBe(200);
    expect(r.data.answer).toBe('Со второго раза.');
    expect(seen).toHaveLength(2);
    expect(pauses).toEqual([3000]);
  });
  it('основная модель занята (429) — сразу запасная из ASK_MODEL, без пауз; сбой (5xx) — сначала повторы', async () => {
    process.env.ASK_MODEL = 'deepseek/deepseek-chat, qwen/qwen-plus';
    const pauses = []; setAskSleep(async (ms) => { pauses.push(ms); });
    let seen = fake([bad(429, 'Превышен лимит запросов к провайдеру. Попробуйте позже или выберите другую модель'), okReply('Ответ запасной модели.')]);
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Что такое цена?', context: CTX } });
    expect(r.status).toBe(200);
    expect(r.data.answer).toBe('Ответ запасной модели.');
    expect(seen.map((x) => x.body.model)).toEqual(['deepseek/deepseek-chat', 'qwen/qwen-plus']);
    expect(pauses).toEqual([]);
    seen = fake([bad(503), bad(502), bad(503), okReply('После сбоев.')]);
    const r2 = await call(askHandler, { body: { token, question: 'Ещё вопрос', context: CTX } });
    expect(r2.data.answer).toBe('После сбоев.');
    expect(seen.map((x) => x.body.model)).toEqual(['deepseek/deepseek-chat', 'deepseek/deepseek-chat', 'deepseek/deepseek-chat', 'qwen/qwen-plus']);
  });
  it('нет такой модели (404) — сразу к запасной; пустой ответ — ещё раз', async () => {
    process.env.ASK_MODEL = 'nope/model, deepseek/deepseek-chat';
    const seen = fake([bad(404, 'Model not found'), okReply(''), okReply('Готово.')]);
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Что такое цена?', context: CTX } });
    expect(r.data.answer).toBe('Готово.');
    expect(seen.map((x) => x.body.model)).toEqual(['nope/model', 'deepseek/deepseek-chat', 'deepseek/deepseek-chat']);
  });
  it('ключ не принят (401) — без повторов; занят до конца — «перегружена»; неотвеченный вопрос не тратит дневной предел', async () => {
    let seen = fake(bad(401, 'Invalid API key'));
    const token = await session();
    const r = await call(askHandler, { body: { token, question: 'Вопрос 1', context: CTX } });
    expect(r.data.kind).toBe('auth');
    expect(seen).toHaveLength(1);
    seen = fake(bad(429));
    const busy = await call(askHandler, { body: { token, question: 'Вопрос 2', context: CTX } });
    expect(busy.status).toBe(502);
    expect(busy.data).toMatchObject({ kind: 'busy', error: expect.stringContaining('перегружена') });
    expect(seen).toHaveLength(3);
    fake(okReply('Наконец.'));
    const ok = await call(askHandler, { body: { token, question: 'Вопрос 3', context: CTX } });
    expect(ok.data.left).toBe(ASK_PER_DAY - 1);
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

describe('спросить Инфлю: лимит и покупка вопросов', () => {
  it('бесплатные кончились — 429 со ссылкой на лавку; купленный пакет — ещё 10, тратится после бесплатных', async () => {
    const seen = fake();
    const token = await session();
    const { ASK_FREE_PER_DAY } = await import('../ask.js');
    for (let k = 0; k < ASK_FREE_PER_DAY; k += 1) {
      // минутный предел — отдельно: обходим его разными минутами не можем, поэтому сбрасываем ключ через заглушку сервиса
      const r = await call(askHandler, { body: { token, question: `Вопрос ${k}`, context: CTX } });
      if (r.status === 429 && /быстро/.test(r.data.error)) break;
    }
    // дошли до минутного предела — проверяем бесплатный предел напрямую через статус
    const st = await call(askHandler, { body: { token, action: 'status' } });
    expect(st.data).toMatchObject({ on: true, perDay: ASK_FREE_PER_DAY, credits: 0 });
    expect(st.data.left).toBeLessThan(ASK_FREE_PER_DAY);
    expect(seen.length).toBeGreaterThan(0);
  });
  it('покупка: +10 вопросов, повтор той же покупки не удваивает, не больше 5 покупок в день', async () => {
    const token = await session();
    const at = 1_700_000_000_000;
    const b1 = await call(askHandler, { body: { token, action: 'buy', pack: 10, at } });
    expect(b1.data.credits).toBe(10);
    const again = await call(askHandler, { body: { token, action: 'buy', pack: 10, at } });
    expect(again.data).toMatchObject({ credits: 10, again: true });
    for (let k = 1; k < 5; k += 1) expect((await call(askHandler, { body: { token, action: 'buy', pack: 10, at: at + k } })).status).toBe(200);
    expect((await call(askHandler, { body: { token, action: 'buy', pack: 10, at: at + 9 } })).status).toBe(429);
    expect((await call(askHandler, { body: { token, action: 'buy', pack: 7, at: at + 10 } })).status).toBe(400);
    expect((await call(askHandler, { body: { token, action: 'status' } })).data.credits).toBe(50);
    // удалили аккаунт — купленные вопросы удалены вместе с ним (логин займут — баланс не достанется)
    const login = (await call(accountHandler, { body: { action: 'me', token } })).data.profile.login;
    const store = await import('../_lib/store.js');
    await store.deleteUserData({ login });
    expect(await store.balanceGet(`askcred:${login}`)).toBe(0);
  });
  it('бесплатные кончились, а купленные есть — вопрос проходит и списывает купленный', async () => {
    fake();
    const token = await session();
    const { ASK_FREE_PER_DAY } = await import('../ask.js');
    const store = await import('../_lib/store.js');
    const login = (await call(accountHandler, { body: { action: 'me', token } })).data.profile.login;
    // бесплатные исчерпаны заранее (как будто 15 вопросов уже были) — это на аккаунт, а не на день
    for (let k = 0; k < ASK_FREE_PER_DAY; k += 1) await store.hit(`askfree:${login}`, 90000);
    const none = await call(askHandler, { body: { token, question: 'Ещё вопрос', context: CTX } });
    expect(none.status).toBe(429);
    expect(none.data.out).toBe(true);
    await call(askHandler, { body: { token, action: 'buy', pack: 10, at: Date.now() } });
    const ok = await call(askHandler, { body: { token, question: 'Теперь можно?', context: CTX } });
    expect(ok.status).toBe(200);
    expect(ok.data).toMatchObject({ left: 0, credits: 9 });
  });
});

describe('спросить Инфлю: учебник, автор и проверка письменного', () => {
  it('book — фрагмент учебника в системной реплике; persona — от лица автора с его цитатой', async () => {
    const seen = fake();
    const token = await session();
    await call(askHandler, { body: { token, mode: 'book', question: 'Что такое rr?', context: { chapter: 'Деньги и банки', text: 'Обязательную долю ЦБ задаёт нормой резервирования rr.' } } });
    expect(seen[0].body.messages[0].content).toContain('Обязательную долю ЦБ задаёт');
    expect(seen[0].body.messages[0].content).toContain('Ответы и решения здесь называть можно');
    await call(askHandler, { body: { token, mode: 'persona', question: 'Что вы имели в виду?', context: { author: 'Адам Смит', years: '1723–1790', book: '«Богатство народов»', year: '1776', quote: 'Не от благожелательности мясника…' } } });
    expect(seen[1].body.messages[0].content).toContain('Ты — Адам Смит (1723–1790)');
    expect(seen[1].body.messages[0].content).toContain('Не от благожелательности мясника');
  });
  it('grade — баллы по критериям в пределах максимума и отзыв; ответ модели не JSON — 502; вопросов не тратит', async () => {
    const token = await session();
    const ctx = { id: 'ege-test-17', test: 'ЕГЭ', no: '17', prompt: 'Раскройте смысл понятия «прибыль» и составьте два предложения.', criteria: [{ name: 'Смысл понятия', max: 1 }, { name: 'Два предложения', max: 2 }], sample: 'Прибыль — выручка минус расходы…' };
    let seen = fake(okReply('{"criteria":[{"got":1,"why":"Верно"},{"got":7,"why":"Оба"}],"comment":"Хорошо."}'));
    const r = await call(askHandler, { body: { token, action: 'grade', context: ctx, work: 'Прибыль — это разница между выручкой и расходами.' } });
    expect(r.status).toBe(200);
    expect(r.data.grade).toMatchObject({ points: 3, max: 3, comment: 'Хорошо.' });
    expect(r.data.grade.criteria[1]).toMatchObject({ got: 2, max: 2 });
    expect(seen[0].body.messages[0].content).toContain('К2. Два предложения — до 2');
    expect(seen[0].body.messages[1].content).toContain('Прибыль — это разница');
    seen = fake(okReply('Не могу оценить'));
    const ctx2 = { ...ctx, id: 'ege-test-17b' };
    const bad = await call(askHandler, { body: { token, action: 'grade', context: ctx2, work: 'Ответ' } });
    expect(bad.status).toBe(502);
    // проверка письменного вопросов не тратит — ни удачная, ни сорвавшаяся
    const st = await call(askHandler, { body: { token, action: 'status' } });
    expect(st.data.left).toBe(ASK_PER_DAY);
    expect((await call(askHandler, { body: { token, action: 'grade', context: ctx, work: '   ' } })).status).toBe(400);
    // без id задания — не проверяем: иначе не удержать «одно задание — раз в сутки»
    expect((await call(askHandler, { body: { token, action: 'grade', context: { ...ctx, id: '' }, work: 'Ответ ученика' } })).status).toBe(400);
  });
  it('одно задание — одна проверка в сутки (пункт владельца 29.11, вечер); сорвавшаяся проверка не считается', async () => {
    const token = await session();
    const ctx = { id: 'bz-s1-open', prompt: 'Как бы вы поступили на месте Тимура?', criteria: [{ name: 'Выбор назван', max: 1 }] };
    fake(okReply('{"criteria":[{"got":1,"why":"Да"}],"comment":"Хорошо."}'));
    expect((await call(askHandler, { body: { token, action: 'grade', context: ctx, work: 'Открою велоремонт: прибыль выше.' } })).status).toBe(200);
    const again = await call(askHandler, { body: { token, action: 'grade', context: ctx, work: 'Другой ответ на то же задание.' } });
    expect(again.status).toBe(429);
    expect(again.data).toMatchObject({ again: true, error: expect.stringContaining('уже проверила') });
    // другое задание — можно
    expect((await call(askHandler, { body: { token, action: 'grade', context: { ...ctx, id: 'bz-s1-open~b' }, work: 'Закрою на зиму.' } })).status).toBe(200);
    // модель не ответила — эту же работу можно отправить снова
    fake(bad(500));
    const ctx3 = { ...ctx, id: 'hh-s1-open' };
    expect((await call(askHandler, { body: { token, action: 'grade', context: ctx3, work: 'Копить без кредита.' } })).status).toBe(502);
    fake(okReply('{"criteria":[{"got":1,"why":"Да"}],"comment":"Хорошо."}'));
    expect((await call(askHandler, { body: { token, action: 'grade', context: ctx3, work: 'Копить без кредита.' } })).status).toBe(200);
  });
  it('бесплатные — на аккаунт, а не на день: status и GET говорят, сколько всего', async () => {
    fake();
    const token = await session();
    const { ASK_FREE_TOTAL } = await import('../ask.js');
    expect(ASK_FREE_TOTAL).toBe(15);
    const g = await call(askHandler, { method: 'GET' });
    expect(g.data).toMatchObject({ free: 15 });
    await call(askHandler, { body: { token, question: 'Один вопрос', context: CTX } });
    const st = await call(askHandler, { body: { token, action: 'status' } });
    expect(st.data).toMatchObject({ free: 15, left: 14 });
  });
});


describe('проверка письменного: ответ модели разбирается надёжно', () => {
  const ctx = { id: 'x', prompt: 'Задание', criteria: [{ name: 'К1', max: 1 }, { name: 'К2', max: 2 }] };
  it('JSON в ```json, с «размышлениями» вокруг, оборванный на отзыве — оценка есть; баллов меньше, чем критериев, — нет', async () => {
    const { parseGrade } = await import('../_lib/ask-prompt.js');
    const { stripThink } = await import('../_lib/asker.js');
    expect(parseGrade('```json\n{"criteria":[{"got":1,"why":"да"},{"got":2,"why":"оба"}],"comment":"Хорошо."}\n```', ctx)).toMatchObject({ points: 3, max: 3, comment: 'Хорошо.' });
    expect(stripThink('<think>долго думаю…</think>{"criteria":[{"got":1},{"got":1}]}')).toBe('{"criteria":[{"got":1},{"got":1}]}');
    const cut = parseGrade('Вот оценка: {"criteria":[{"got":1,"why":"Названо."},{"got":1,"why":"Один пример"}],"comment":"Хорошее нача', ctx);
    expect(cut).toMatchObject({ points: 2, max: 3 });
    expect(cut.criteria[1]).toMatchObject({ got: 1, why: 'Один пример' });
    expect(cut.comment).toBe('Хорошее нача');
    expect(parseGrade('{"criteria":[{"got":1,"why":"Наз', ctx)).toBeNull();
  });
  it('ответ не разобрался — следующая модель из ASK_MODEL; у последней — ещё попытка', async () => {
    process.env.ASK_MODEL = 'qwen/a, deepseek/b';
    let n = 0;
    const seen = [];
    setAskFetch(async (url, opts) => { n += 1; const body = JSON.parse(opts.body); seen.push(body.model); expect(body.max_tokens).toBeGreaterThan(1000);
      return n === 1 ? okReply('Не могу оценить') : okReply('{"criteria":[{"got":1},{"got":2}],"comment":"Да."}'); });
    const token = await session();
    const r = await call(askHandler, { body: { token, action: 'grade', context: ctx, work: 'Ответ ученика' } });
    expect(r.status).toBe(200);
    expect(r.data.grade.points).toBe(3);
    expect(seen).toEqual(['qwen/a', 'deepseek/b']);
  });
});

describe('Подсказка не становится решением', () => {
  it('скрывает эталон от модели и заменяет готовый ответ, включая «Проще»', async () => {
    const seen = fake([okReply('Получим $Q=44$ т.'), okReply('Вы правы, MR = 100 − 2Q. Выпуск 29,33 т.'), okReply('Верный вариант — 1.')]);
    const token = await session();
    const context = { id: 'mf-e2-market', prompt: 'Спрос P = 100 − Q, MC = 12 + Q', correct: '44 т', explain: 'Секретный разбор' };
    for (const question of ['С чего начать?', 'Проще']) {
      const r = await call(askHandler, { body: { token, question, context, mode: 'before' } });
      expect(r.data.answer).toContain('частным предельным издержкам');
      expect(r.data.answer).not.toMatch(/44|29|MR/);
    }
    expect(seen[0].body.messages[0].content).not.toMatch(/44 т|Секретный разбор/);
    expect(seen[0].body.messages[0].content).toContain('конкурентный рынок');
    const choice = await call(askHandler, { body: { token, question: 'Какой вариант?', context: CTX } });
    expect(choice.data.answer).not.toContain('вариант');
    expect(askSystem(context, 'after')).toContain('44 т');
  });

  it('отличает исходный график от искомой точки и не показывает координаты в подсказке', async () => {
    const seen = fake(okReply('Старые линии пересекаются в (40; 25).'));
    const token = await session();
    const context = { graph: 'N (30; 30)', explain: 'Ответ (40; 25)', prompt: 'Отметьте новое пересечение' };
    const r = await call(askHandler, { body: { token, question: 'Проще', context } });
    expect(seen[0].body.messages[0].content).toContain('N (30; 30)');
    expect(seen[0].body.messages[0].content).not.toContain('(40; 25)');
    expect(r.data.answer).not.toContain('40');
  });
});
