/* другое письменное задание на Пути (пункт владельца 29.11, вечер): у каждого открытого вопроса уроков — второй вариант
   на ту же тему, другой по тексту, с разбором. */
import { describe, it, expect } from 'vitest';
import { OPEN_ALTS, altId } from '../open-alts.js';
import { EXERCISES } from '../course.js';
import { parseBlocks } from '../../textbook/markdown.js';
import { plainText } from '../../textbook/content.js';

const words = (t) => t.split(/\s+/).filter(Boolean).length;
const flat = (blocks) => blocks.map((b) => (b.inline ? plainText(b.inline) : '')).join(' ');

describe('другое письменное задание', () => {
  const opens = Object.values(EXERCISES).filter((e) => e.kind === 'open');
  it('у каждого открытого вопроса уроков — свой второй вариант', () => {
    expect(opens.length).toBeGreaterThanOrEqual(28);
    opens.forEach((e) => expect(OPEN_ALTS[e.id], e.id).toBeTruthy());
    Object.keys(OPEN_ALTS).forEach((id) => expect(EXERCISES[id], id).toBeTruthy());
  });
  it('вариант — другой по тексту, с вопросом и разбором; разметка разбирается', () => {
    opens.forEach((e) => {
      const a = OPEN_ALTS[e.id];
      const prompt = flat(parseBlocks(a.prompt)); const explain = flat(parseBlocks(a.explain));
      expect(prompt, e.id).not.toBe(flat(e.prompt));
      expect(prompt, e.id).toMatch(/\?|Объясните|Ответьте/);
      expect(words(prompt), e.id).toBeGreaterThanOrEqual(10);
      expect(words(explain), e.id).toBeGreaterThanOrEqual(25);
      expect(explain, e.id).toContain('Сравните');
    });
    expect(altId('sc-radio-air-q')).toBe('sc-radio-air-q~b');
  });
});
