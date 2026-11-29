/* Пункты владельца от 8 ноября 2026 — проверки правил (docs/mechanics.md). */
import { describe, it, expect } from 'vitest';
import { emptyLearn, recordAttempt, mergeLearn, normalizeLearn, syncStreak, streakNow, dailyOf } from '../../textbook/learn-state.js';

const at = (h, m = 0) => new Date(Date.UTC(2026, 10, 8, h, m)).getTime();

describe('серия и параллельный урок на двух устройствах', () => {
  it('сценарий владельца: на телефоне ошибка и один верный, на ПК урок продолжили позже — серия не сохраняется', () => {
    // общий прогресс: серия 5, оба устройства его получили
    let base = emptyLearn();
    for (let i = 0; i < 5; i += 1) base = recordAttempt(base, 'choice', true, 1000, { now: at(10, i) });
    expect(streakNow(base, at(10, 5))).toBe(5);
    // телефон: ошибка, вышел, прошёл ещё одну карточку
    let phone = recordAttempt(base, 'choice', false, 1000, { now: at(10, 10) });
    phone = recordAttempt(phone, 'choice', true, 1000, { now: at(10, 11) });
    expect(streakNow(phone, at(10, 11))).toBe(1);
    // ПК не знал об ошибке: ответил позже — серия 6
    let pc = recordAttempt(base, 'choice', true, 1000, { now: at(10, 20) });
    pc = syncStreak(pc, 6, at(10, 20));
    expect(streakNow(pc, at(10, 20))).toBe(6);
    // слияние в любом порядке — серия телефона (обнулённая позже начала серии ПК), а не «последний ответ»
    const m1 = mergeLearn(pc, phone); const m2 = mergeLearn(phone, pc);
    expect(m1.run).toEqual(m2.run);
    expect(m1.run.n).toBe(1);
    // сегодняшняя часть серии (задание дня) — тоже не больше серии; лучшая за день остаётся
    expect(dailyOf(m1, at(10, 30)).rc).toBe(1);
    expect(dailyOf(m1, at(10, 30)).r).toBe(6);
    // следующий верный на ПК — 2, а не 7
    expect(streakNow(recordAttempt(m1, 'choice', true, 1000, { now: at(10, 31) }), at(10, 31))).toBe(2);
  });
  it('без ошибок слияние прежнее: побеждает более поздняя серия; запись без обнулений — { n, at }', () => {
    let a = emptyLearn();
    a = recordAttempt(a, 'choice', true, 1000, { now: at(9) });
    let b = recordAttempt(a, 'choice', true, 1000, { now: at(9, 5) });
    b = recordAttempt(b, 'choice', true, 1000, { now: at(9, 6) });
    expect(b.run).toEqual({ n: 3, at: at(9, 6) });
    expect(mergeLearn(a, b).run).toEqual({ n: 3, at: at(9, 6) });
  });
  it('время обнуления переживает сохранение и обновляется только при новом обнулении', () => {
    let s = recordAttempt(emptyLearn(), 'choice', true, 1000, { now: at(8) });
    s = recordAttempt(s, 'choice', false, 1000, { now: at(8, 1) });
    expect(s.run).toEqual({ n: 0, at: at(8, 1), z: at(8, 1) });
    // ещё ошибка подряд — серия и так 0: время обнуления то же
    s = recordAttempt(s, 'choice', false, 1000, { now: at(8, 2) });
    expect(s.run.z).toBe(at(8, 1));
    s = recordAttempt(s, 'choice', true, 1000, { now: at(8, 3) });
    expect(s.run).toEqual({ n: 1, at: at(8, 3), z: at(8, 1) });
    expect(normalizeLearn(JSON.parse(JSON.stringify(s))).run).toEqual(s.run);
    // молния урока погасла на повторе — то же обнуление
    const t = syncStreak(s, 0, at(8, 4));
    expect(t.run).toEqual({ n: 0, at: at(8, 4), z: at(8, 4) });
  });
});

describe('«Чтение» на алмаз', async () => {
  await import('../reading-gems.js');
  const { READINGS, quizWho, isReadGem } = await import('../reading.js');
  const { markReadGem } = await import('../../textbook/learn-state.js');
  const { courseLevel } = await import('../grade.js');
  // с 29.11 вместо начала цитаты — пересказ мысли страницы (пункт владельца 29.11, п. 1): начало можно было запомнить, не поняв
  it('«Чья это мысль?»: у каждой мысли верный ответ среди вариантов; авторы подборки и один чужой; мысль — пересказом', () => {
    READINGS.forEach((r) => {
      const q = quizWho(r);
      expect(q).toHaveLength(r.pages.length);
      q.forEach((it) => {
        expect(it.options, r.id).toContain(it.answer);
        expect(new Set(it.options).size, r.id).toBe(it.options.length);
        expect(it.options.length, r.id).toBeGreaterThanOrEqual(2);
        const own = new Set(r.pages.map((p) => p.author));
        expect(it.options.filter((o) => ![...own].some((a) => o.startsWith(`${a},`))), r.id).toHaveLength(1);
        expect(it.quote.split(/\s+/).length, r.id).toBeLessThanOrEqual(30);
        expect(it.quote, r.id).toBe(r.pages[it.k].gist);
        expect(r.pages[it.k].quote.startsWith(it.quote.split(/\s+/).slice(0, 5).join(' ')), r.id).toBe(false);
      });
    });
  });
  it('алмаз — один раз, на всех устройствах; засчитывает и прочтение; в уровне знаний — +1', () => {
    const s0 = emptyLearn();
    const s = markReadGem(s0, 'read-choice', at(9));
    expect(isReadGem(s, 'read-choice')).toBe(true);
    expect(s.read['read-choice']).toBe(at(9));
    expect(markReadGem(s, 'read-choice', at(10))).toBe(s);
    const m = mergeLearn(normalizeLearn(JSON.parse(JSON.stringify(s))), markReadGem(s0, 'read-choice', at(11)));
    expect(m.readGem['read-choice']).toBe(at(9));
    expect(courseLevel(s).parts.diamond - courseLevel({ ...s, readGem: {} }).parts.diamond).toBe(1);
  });
});

describe('задание дня «N верных ответов» — и в особых уроках (08.11, вечер)', async () => {
  const { countAnswers, dailyOf: daily } = await import('../../textbook/learn-state.js');
  it('ответы особого урока — в счёт верных ответов дня; серию не трогают', () => {
    let s = recordAttempt(emptyLearn(), 'choice', true, 1000, { now: at(10) });
    const run = s.run;
    s = countAnswers(s, 3, 4, at(11));
    expect(daily(s, at(11))).toMatchObject({ a: 5, c: 4 });
    expect(s.run).toEqual(run);
    // ничего не ответили — то же состояние; верных не больше ответов
    expect(countAnswers(s, 0, 0, at(12))).toBe(s);
    expect(daily(countAnswers(s, 9, 2, at(12)), at(12)).c).toBe(6);
  });
});

describe('особые уроки платят монеты, как урок (08.11, вечер)', async () => {
  const { extraCoins, extraKey, earn, hasClaim, COIN } = await import('../rewards.js');
  const { finishLesson } = await import('../../textbook/learn-state.js');
  const { dupeFine } = await import('../audit.js');
  it('впервые — 10, без ошибок — ещё 5; повтор — без монет; ключ x:<id> — один раз', () => {
    expect(extraCoins({ fresh: true, accuracy: 100 })).toBe(COIN.lesson + COIN.perfect);
    expect(extraCoins({ fresh: true, accuracy: 80 })).toBe(COIN.lesson);
    expect(extraCoins({ fresh: false, accuracy: 100 })).toBe(0);
    expect(extraKey('draw-ppf')).toBe('x:draw-ppf');
    const s = earn(emptyLearn(), 15, extraKey('draw-ppf'), at(10));
    expect(hasClaim(s, 'x:draw-ppf')).toBe(true);
    expect(earn(s, 15, extraKey('draw-ppf'), at(11))).toBe(s);
  });
  it('монеты особых уроков — в честной границе списания: честному ученику ничего не списывается', () => {
    let s = finishLesson(emptyLearn(), 'sc-i1', { xp: 20, accuracy: 100, now: at(9) });
    s = earn(s, COIN.lesson + COIN.perfect, 'l:sc-i1', at(9));
    // дюжина особых уроков — больше запаса в 100 монет: их покрывает граница по законченным прохождениям
    Array.from({ length: 12 }, (_, i) => `x-${i}`).forEach((id, i) => {
      s = finishLesson(s, null, { xp: 10, accuracy: 100, now: at(10, i), kind: 'graph', extra: { fresh: true } });
      s = earn(s, extraCoins({ fresh: true, accuracy: 100 }), extraKey(id), at(10, i));
    });
    expect(dupeFine(s, at(12)).coins).toBe(0);
  });
});

describe('алмаз — у всех особых уроков (08.11, вечер)', async () => {
  const { PEOPLE, quizIdea } = await import('../people.js');
  const { GRAPHS, graphCloze } = await import('../graphs.js');
  const { markGem, hasGem } = await import('../../textbook/learn-state.js');
  const { courseLevel } = await import('../grade.js');
  const { extraCoins, extraKey, COIN } = await import('../rewards.js');
  const { coinCeiling } = await import('../audit.js');
  it('«Чья это идея?»: верный среди вариантов, имена не повторяются, чужой — ровно один; в идее нет фамилии автора', () => {
    PEOPLE.forEach((g) => {
      const q = quizIdea(g);
      expect(q).toHaveLength(g.people.length);
      const own = new Set(g.people.map((p) => p.name));
      q.forEach((it) => {
        expect(it.options, g.id).toContain(it.answer);
        expect(new Set(it.options).size, g.id).toBe(it.options.length);
        expect(it.options.filter((o) => !own.has(o)), g.id).toHaveLength(1);
        expect(it.idea.includes(it.answer.split(' ').pop().slice(0, 5)), `${g.id}: ${it.answer}`).toBe(false);
      });
      // верный — не на одном и том же месте у всех идей
      expect(new Set(q.map((it) => it.options.indexOf(it.answer))).size, g.id).toBeGreaterThan(1);
      // люди урока в вариантах — не в том порядке, в каком их показывали (жалоба 19.11: «буквально по порядку люди идут»)
      const names = g.people.map((p) => p.name);
      q.forEach((it) => { const at = names.map((n) => it.options.indexOf(n)); expect(at.every((x, i) => i === 0 || x > at[i - 1]), `${g.id}: ${it.options.join(', ')}`).toBe(false); });
      // с тем же числом захода — тот же порядок: урок можно продолжить
      expect(quizIdea(g)).toEqual(q);
    });
  });
  // пункт владельца 22.11, п. 8: «в тесте люди идут по порядку, тебе нужно просто запомнить, кто за кем идёт»
  it('алмазные тесты «Чья это идея?» и «Кто это сказал?»: ни один вопрос не на своём месте из урока; порядок — свой у каждого захода', async () => {
    await import('../reading-gems.js');
    const { READINGS, quizWho } = await import('../reading.js');
    const orders = new Set();
    for (let seed = 1; seed <= 40; seed += 1) {
      PEOPLE.forEach((g) => {
        const q = quizIdea(g, seed);
        expect(q.map((it) => it.k).sort()).toEqual(g.people.map((_, i) => i));
        q.forEach((it, pos) => expect(it.k, `${g.id} #${seed}`).not.toBe(pos));
        if (g === PEOPLE[0]) orders.add(q.map((it) => it.k).join());
      });
      READINGS.forEach((r) => quizWho(r, seed).forEach((it, pos) => expect(it.k, `${r.id} #${seed}`).not.toBe(pos)));
    }
    // у трёх человек ровно два порядка без совпадений — встречаются оба
    expect(orders.size).toBe(2);
    expect(quizIdea(PEOPLE[0], 7)).toEqual(quizIdea(PEOPLE[0], 7));
  });
  it('«Разбор графика» на алмаз: в каждом графике не меньше пяти пропусков; пропуск — выделенное в тексте шага; варианты разные', () => {
    GRAPHS.forEach((g) => {
      const c = graphCloze(g);
      expect(c.filter(Boolean).length, g.id).toBeGreaterThanOrEqual(5);
      c.forEach((q, k) => {
        if (!q) return;
        expect(`${q.before}**${q.term}**${q.after}`, `${g.id}#${k}`).toBe(g.steps[k].text);
        expect(q.options, `${g.id}#${k}`).toContain(q.term);
        expect(q.options.length, `${g.id}#${k}`).toBeGreaterThanOrEqual(2);
        expect(new Set(q.options.map((o) => o.toLowerCase())).size, `${g.id}#${k}`).toBe(q.options.length);
      });
    });
  });
  it('отметка алмаза — один раз, на всех устройствах (раньшее время); в уровне знаний — +1; на дороге — ромб', () => {
    const s0 = emptyLearn();
    const s = markGem(s0, 'graph-ppf', at(9));
    expect(hasGem(s, 'graph-ppf')).toBe(true);
    expect(markGem(s, 'graph-ppf', at(10))).toBe(s);
    const m = mergeLearn(normalizeLearn(JSON.parse(JSON.stringify(s))), markGem(s0, 'graph-ppf', at(11)));
    expect(m.gems['graph-ppf']).toBe(at(9));
    expect(courseLevel(s).parts.diamond - courseLevel(s0).parts.diamond).toBe(1);
    expect(hasGem(markGem(s0, 'people-scarcity'), 'people-scarcity')).toBe(true);
  });
  it('монеты за алмаз особого урока — как за алмаз урока, один раз; не взят или уже был — без монет; в границе списания учтены', () => {
    expect(extraCoins({ diamond: true, won: true, accuracy: 100 })).toBe(COIN.diamond + COIN.diamondPerfect);
    expect(extraCoins({ diamond: true, won: true, gem: true, accuracy: 100 })).toBe(0);
    expect(extraCoins({ diamond: true, won: false, accuracy: 80 })).toBe(0);
    expect(extraKey('draw-ppf', true)).toBe('xd:draw-ppf');
    const s = markGem(markGem(emptyLearn(), 'graph-ppf'), 'draw-ppf');
    expect(coinCeiling({ ...s, readGem: { 'read-choice': 1 } }).parts.gems).toBe(3 * (COIN.diamond + COIN.diamondPerfect));
  });
});

/* Пункт владельца 19.11, п. 10: «персоналии почему-то сбрасывают серию верных ответов, точнее она там не верная» — особые
   уроки начинают «верно подряд» с бессрочной серии, как обычный урок (learn-lesson.jsx — streakNow), а не с нуля. */
describe('особые уроки: серия «верно подряд» продолжает бессрочную', () => {
  it('каждый особый урок начинает серию со streakNow(learn), если не продолжает сохранённый', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['learn-people.jsx', 'learn-graph.jsx', 'learn-draw.jsx', 'learn-reading.jsx']) {
      const src = readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
      expect(src, f).toMatch(/useAnswerRun\(was \? was\.run \|\| 0 : streakNow\(learn \|\| \{\}\)/);
    }
  });
});
