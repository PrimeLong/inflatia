/* «Чтение»: подборки цитат — у каждой страницы автор, книга и год, контекст и вопрос с одним
   верным ответом; «найдите в цитате» — искомые слова действительно в цитате; прочитанное — одно на
   все устройства, опыт — один раз. */
import { describe, it, expect } from 'vitest';
import { READINGS, READING_BY_UNIT, quoteWords, isRead, readingOpen, shelfOf, pageAsk, checkRead, quizWho, READ_KINDS } from '../reading.js';
import '../reading-gems.js';
import { UNIT_BY_ID, pathState } from '../course.js';
import { emptyLearn, markRead, normalizeLearn, mergeLearn, finishLesson } from '../../textbook/learn-state.js';

const words = (t) => t.split(/\s+/).filter(Boolean).length;

describe('подборки цитат', () => {
  it('у каждой — юнит Пути с уроками, цвет, корешок и 3–4 страницы', () => {
    expect(READINGS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(READINGS.map((r) => r.id)).size).toBe(READINGS.length);
    READINGS.forEach((r) => {
      expect(UNIT_BY_ID[r.unitId] && UNIT_BY_ID[r.unitId].lessons.length, r.id).toBeTruthy();
      expect(r.color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(r.spine.length, r.id).toBeLessThanOrEqual(10);
      expect(r.pages.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.pages.length, r.id).toBeLessThanOrEqual(4);
    });
    expect(Object.keys(READING_BY_UNIT)).toHaveLength(READINGS.length);
  });
  it('страница: автор и годы, книга и год, короткий контекст, вопрос', () => {
    READINGS.flatMap((r) => r.pages.map((p, k) => [`${r.id}/${k + 1}`, p])).forEach(([id, p]) => {
      expect(p.author, id).toMatch(/^[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)? /);
      expect(p.years, id).toMatch(/\d{4}/);
      expect(p.year, id).toBeGreaterThan(1700);
      expect(p.year, id).toBeLessThan(2000);
      expect(p.book.length, id).toBeGreaterThan(5);
      expect(p.initials, id).toMatch(/^[А-ЯЁ]{2}$/);
      expect(words(p.quote), id).toBeLessThanOrEqual(45);
      expect(words(p.context), id).toBeLessThanOrEqual(45);
      expect(words(p.ask.explain), id).toBeLessThanOrEqual(50);
      expect(['choice', 'mark'], id).toContain(p.ask.kind);
    });
  });
  it('выбор: один верный, у неверных — почему; верный не длиннее неверных больше чем на четверть', () => {
    READINGS.flatMap((r) => r.pages).filter((p) => p.ask.kind === 'choice').forEach((p) => {
      const ok = p.ask.options.filter((o) => o.ok);
      expect(ok, p.ask.prompt).toHaveLength(1);
      p.ask.options.filter((o) => !o.ok).forEach((o) => expect(o.why, o.text).toBeTruthy());
      const right = ok[0].text.length; const wrong = Math.max(...p.ask.options.filter((o) => !o.ok).map((o) => o.text.length));
      expect(right, p.ask.prompt).toBeLessThanOrEqual(wrong * 1.25 + 3);
    });
  });
  it('«найдите в цитате»: искомые слова есть в цитате, нажатие на любое из них — верно', () => {
    const marks = READINGS.flatMap((r) => r.pages).filter((p) => p.ask.kind === 'mark');
    expect(marks.length).toBeGreaterThanOrEqual(4);
    marks.forEach((p) => {
      expect(p.quote, p.ask.mark).toContain(p.ask.mark);
      const ws = quoteWords(p.quote, p.ask.mark);
      expect(ws.filter((w) => w.hit).map((w) => w.w).join(' ').replace(/[.,;:]$/, '')).toBe(p.ask.mark);
      expect(ws.map((w) => w.w).join(' ')).toBe(p.quote.split(/\s+/).join(' '));
    });
  });
});

/* алмаз (пункты владельца 29.11, пп. 1–2): у каждой страницы свой вопрос — не тот, что на обычном уровне, и чаще нового
   вида; «Чья это мысль?» — по пересказу, а не по началу цитаты; «перед этим» — что автор говорит до цитаты (жалоба mx0lrbgr) */
describe('«Чтение» на алмаз', () => {
  const pages = READINGS.flatMap((r) => r.pages.map((p, k) => [`${r.id}/${k + 1}`, p]));
  it('у каждой страницы — вопрос алмаза известного вида, другой, чем на обычном уровне; новых видов — больше половины', () => {
    pages.forEach(([id, p]) => {
      expect(p.gemAsk, id).toBeTruthy();
      expect(READ_KINDS, id).toContain(p.gemAsk.kind);
      expect(p.gemAsk.prompt, id).not.toBe(p.ask.prompt);
      expect(pageAsk(p, true), id).toBe(p.gemAsk);
      expect(pageAsk(p, false), id).toBe(p.ask);
      expect(words(p.gemAsk.explain), id).toBeLessThanOrEqual(50);
    });
    const fresh = pages.filter(([, p]) => ['agree', 'gap', 'order', 'open'].includes(p.gemAsk.kind));
    expect(fresh.length).toBeGreaterThan(pages.length / 2);
    ['agree', 'gap', 'order', 'open'].forEach((k) => expect(pages.some(([, p]) => p.gemAsk.kind === k), k).toBe(true));
    // в каждой подборке на алмазе — хотя бы два разных вида
    READINGS.forEach((r) => expect(new Set(r.pages.map((p) => p.gemAsk.kind)).size, r.id).toBeGreaterThanOrEqual(2));
  });
  it('пересказ мысли и «перед этим» — у каждой страницы; пересказ не повторяет начало цитаты', () => {
    pages.forEach(([id, p]) => {
      expect(words(p.gist), id).toBeGreaterThanOrEqual(6);
      expect(words(p.gist), id).toBeLessThanOrEqual(30);
      expect(words(p.before), id).toBeGreaterThanOrEqual(8);
      expect(words(p.before), id).toBeLessThanOrEqual(60);
      const head = p.quote.split(/\s+/).slice(0, 5).join(' ');
      expect(p.gist.includes(head), id).toBe(false);
    });
  });
  it('пропуск: пропущенные слова — в цитате и среди вариантов, варианты разные', () => {
    pages.filter(([, p]) => p.gemAsk.kind === 'gap').forEach(([id, p]) => {
      const a = p.gemAsk;
      expect(p.quote, id).toContain(a.gap);
      expect(a.options, id).toContain(a.gap);
      expect(new Set(a.options).size, id).toBe(a.options.length);
      expect(a.options.length, id).toBeGreaterThanOrEqual(3);
      expect(checkRead(a, { pick: a.options.indexOf(a.gap) }), id).toBe(true);
      expect(checkRead(a, { pick: a.options.findIndex((o) => o !== a.gap) }), id).toBe(false);
    });
  });
  it('«Согласился бы автор?»: 3–4 утверждения, есть и «да», и «нет», у «нет» — почему', () => {
    pages.filter(([, p]) => p.gemAsk.kind === 'agree').forEach(([id, p]) => {
      const { items } = p.gemAsk;
      expect(items.length, id).toBeGreaterThanOrEqual(3);
      expect(items.length, id).toBeLessThanOrEqual(4);
      expect(items.some((it) => it.ok) && items.some((it) => !it.ok), id).toBe(true);
      items.forEach((it) => { expect(typeof it.ok, id).toBe('boolean'); if (!it.ok) expect(it.why, it.text).toBeTruthy(); });
      expect(checkRead(p.gemAsk, { picks: items.map((it) => it.ok) }), id).toBe(true);
      expect(checkRead(p.gemAsk, { picks: items.map((it, k) => (k ? it.ok : !it.ok)) }), id).toBe(false);
    });
  });
  it('ход мысли: 3–5 шагов, разные; засчитан только порядок автора', () => {
    pages.filter(([, p]) => p.gemAsk.kind === 'order').forEach(([id, p]) => {
      const { parts } = p.gemAsk;
      expect(parts.length, id).toBeGreaterThanOrEqual(3);
      expect(parts.length, id).toBeLessThanOrEqual(5);
      expect(new Set(parts).size, id).toBe(parts.length);
      expect(checkRead(p.gemAsk, { order: parts.map((_, k) => k) }), id).toBe(true);
      expect(checkRead(p.gemAsk, { order: parts.map((_, k) => k).reverse() }), id).toBe(false);
      expect(checkRead(p.gemAsk, { order: [0] }), id).toBe(false);
    });
  });
  it('своими словами: критерии с баллами и образец ответа', () => {
    pages.filter(([, p]) => p.gemAsk.kind === 'open').forEach(([id, p]) => {
      const a = p.gemAsk;
      expect(a.criteria.length, id).toBeGreaterThanOrEqual(2);
      a.criteria.forEach((c) => { expect(c.name, id).toBeTruthy(); expect(c.max, id).toBeGreaterThanOrEqual(1); });
      expect(words(a.sample), id).toBeGreaterThanOrEqual(10);
    });
  });
  it('выбор на алмазе: один верный, у неверных — почему', () => {
    pages.filter(([, p]) => p.gemAsk.kind === 'choice').forEach(([id, p]) => {
      const ok = p.gemAsk.options.filter((o) => o.ok);
      expect(ok, id).toHaveLength(1);
      p.gemAsk.options.filter((o) => !o.ok).forEach((o) => expect(o.why, o.text).toBeTruthy());
    });
  });
  it('«Чья это мысль?» — пересказы, а не начала цитат', () => {
    READINGS.forEach((r) => {
      const items = quizWho(r);
      expect(items, r.id).toHaveLength(r.pages.length);
      items.forEach((it) => { expect(it.gist, r.id).toBe(true); expect(it.quote, r.id).toBe(r.pages[it.k].gist); });
    });
  });
});

describe('прочитанное', () => {
  it('открывается после первого урока юнита', () => {
    const unit = (learn) => pathState(learn).find((s) => s.course.id === 'scarcity');
    expect(readingOpen(unit(emptyLearn()))).toBe(false);
    const s = finishLesson(emptyLearn(), 'sc-i1', { xp: 10, accuracy: 90, now: 1e12 });
    expect(readingOpen(unit(s))).toBe(true);
  });
  it('markRead — один раз; при слиянии устройств — более раннее время; на полке — прочитанные', () => {
    let s = markRead(emptyLearn(), 'read-choice', 5000);
    expect(isRead(s, 'read-choice')).toBe(true);
    expect(markRead(s, 'read-choice', 9000)).toBe(s);
    const other = markRead(markRead(emptyLearn(), 'read-choice', 3000), 'read-hand', 4000);
    s = mergeLearn(normalizeLearn(s), normalizeLearn(other));
    expect(s.read).toEqual({ 'read-choice': 3000, 'read-hand': 4000 });
    expect(shelfOf(s).filter((b) => b.done).map((b) => b.id)).toEqual(['read-choice', 'read-hand']);
  });
});
