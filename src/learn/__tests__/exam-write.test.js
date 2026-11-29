/* ЕГЭ и ОГЭ (пункт владельца 29.11, п. 8): письменные задания по образцу экзамена — баллы критериев равны баллам формы,
   у каждого — образец; таблицы опроса сходятся в 100%; часть 1 — задания экзамена из пройденных уроков. */
import { describe, it, expect } from 'vitest';
import { EXAM_WRITE, EXAM_WRITE_BY_ID, WRITE_FORMS, formOf, maxOf, writeNumbers, loadWrites, saveWrite, tableText, taskText } from '../exam-write.js';
import { UNIT_BY_ID, UNITS, examDrillIds, buildExamDrill, EXAM_DRILL_MAX, EXERCISES } from '../course.js';
import { ASK_LIMITS } from '../../../api/_lib/ask-prompt.js';

const words = (t) => t.split(/\s+/).filter(Boolean).length;

describe('письменные задания ЕГЭ и ОГЭ', () => {
  it('у каждого — юнит Пути, форма экзамена и критерии на все баллы формы', () => {
    expect(new Set(EXAM_WRITE.map((t) => t.id)).size).toBe(EXAM_WRITE.length);
    EXAM_WRITE.forEach((t) => {
      expect(UNIT_BY_ID[t.unitId], t.id).toBeTruthy();
      expect(formOf(t), t.id).toBeTruthy();
      expect(maxOf(t), t.id).toBe(formOf(t).points);
      t.criteria.forEach((c) => { expect(c.name.length, t.id).toBeLessThanOrEqual(ASK_LIMITS.criterion); expect(c.max).toBeGreaterThanOrEqual(1); expect(c.max).toBeLessThanOrEqual(5); });
      expect(t.criteria.length, t.id).toBeLessThanOrEqual(ASK_LIMITS.criteria);
      expect(words(t.sample), t.id).toBeGreaterThanOrEqual(15);
      expect(t.sample.length, t.id).toBeLessThanOrEqual(ASK_LIMITS.explain);
      // формулировка с таблицей уходит на проверку целиком
      expect(taskText(t).length, t.id).toBeLessThanOrEqual(ASK_LIMITS.prompt);
      if (t.figure && t.figure.table) expect(taskText(t), t.id).toContain(tableText(t.figure.table));
    });
    expect(EXAM_WRITE_BY_ID['ege21-coffee'].no).toBe(21);
  });
  it('все формы — в деле: ЕГЭ 19, 21, 22, 24, 25 и ОГЭ 1, 12; заданий каждой формы — не меньше двух', () => {
    expect(writeNumbers('ЕГЭ')).toEqual([19, 21, 22, 24, 25]);
    expect(writeNumbers('ОГЭ')).toEqual([1, 12]);
    Object.keys(WRITE_FORMS).forEach((k) => expect(EXAM_WRITE.filter((t) => `${t.test}:${t.no}` === k).length, k).toBeGreaterThanOrEqual(2));
  });
  it('график ЕГЭ 21 — сдвиг одной из кривых; таблица ОГЭ 12 — проценты в каждой группе дают 100', () => {
    EXAM_WRITE.filter((t) => t.no === 21).forEach((t) => expect(['D+', 'D-', 'S+', 'S-'], t.id).toContain(t.figure.graph));
    EXAM_WRITE.filter((t) => t.test === 'ОГЭ' && t.no === 12).forEach((t) => {
      const { head, rows } = t.figure.table;
      for (let c = 1; c < head.length; c += 1) expect(rows.reduce((a, r) => a + r[c], 0), `${t.id}: ${head[c]}`).toBe(100);
    });
  });
  it('ЕГЭ 25 — три части по номерам, ЕГЭ 22 — четыре вопроса', () => {
    EXAM_WRITE.filter((t) => t.no === 25).forEach((t) => { expect(t.prompt.map((p) => p.slice(0, 5))).toEqual(['25.1.', '25.2.', '25.3.']); expect(t.criteria.map((c) => c.max)).toEqual([2, 1, 3]); });
    EXAM_WRITE.filter((t) => t.no === 22).forEach((t) => { expect(t.prompt[1], t.id).toMatch(/1\).*2\).*3\).*4\)/s); expect(t.criteria).toHaveLength(4); });
  });
  it('результат на устройстве: лучший балл не уменьшается', () => {
    const store = {};
    globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
    saveWrite('ege21-coffee', { points: 2, max: 3, text: 'ответ' });
    saveWrite('ege21-coffee', { points: 1, max: 3, text: 'второй' });
    expect(loadWrites()['ege21-coffee']).toMatchObject({ best: 2, max: 3, text: 'второй' });
    delete globalThis.localStorage;
  });
});

describe('ЕГЭ и ОГЭ, часть 1: задания экзамена из пройденных уроков', () => {
  const examLessons = UNITS.flatMap((u) => u.lessons).filter((l) => l.exercises.some((e) => e.kind === 'exam'));
  it('ничего не пройдено — пусто; пройдены уроки — их задания экзамена, по ЕГЭ или ОГЭ отдельно', () => {
    expect(examDrillIds({ lessons: {} })).toEqual([]);
    expect(examLessons.length).toBeGreaterThanOrEqual(5);
    const learn = { lessons: Object.fromEntries(examLessons.map((l) => [l.id, { runs: 1 }])) };
    const all = examDrillIds(learn);
    expect(all.length).toBeGreaterThanOrEqual(10);
    all.forEach((id) => expect(EXERCISES[id].kind).toBe('exam'));
    const ege = examDrillIds(learn, 'ЕГЭ'); const oge = examDrillIds(learn, 'ОГЭ');
    expect(ege.length + oge.length).toBe(all.length);
    ege.forEach((id) => expect(EXERCISES[id].test).toBe('ЕГЭ'));
    const { items } = buildExamDrill(learn, () => 0.3);
    expect(items.length).toBe(Math.min(EXAM_DRILL_MAX, new Set(all).size));
    items.forEach((it) => expect(it.kind).toBe('exam'));
  });
});
