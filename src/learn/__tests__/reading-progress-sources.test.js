import { afterEach, expect, it, vi } from 'vitest';
import { askSources, checkReferences } from '../../../api/_lib/ask-sources.js';
import { bookProgress, saveBookVisit } from '../book-progress.js';
import { READING_SOURCES } from '../reading-sources.js';
import { READINGS } from '../reading.js';

afterEach(() => vi.unstubAllGlobals());

it('засчитывает только просмотренные абзацы и хранит последнюю позицию отдельно', () => {
  const values = new Map();
  vi.stubGlobal('localStorage', { getItem: (key) => values.get(key), setItem: (key, val) => values.set(key, val) });
  const book = { id: 'book', passages: [{ id: 'a', text: ['Первый абзац', 'Второй абзац'] }, { id: 'b', text: ['Третий абзац'] }] };
  saveBookVisit(book, { chapter: 'b', index: 0 }, 1, 700, 180);
  expect(bookProgress(book)).toMatchObject({ progress: 0, seconds: 1, position: { chapter: 'b', index: 0 } });
  saveBookVisit(book, { chapter: 'a', index: 0 }, 4, 4000, 180);
  expect(bookProgress(book)).toMatchObject({ progress: 1 / 3, chapters: { a: .5, b: 0 }, completed: 0, seconds: 5 });
  saveBookVisit(book, { chapter: 'a', index: 1 }, 4, 4000, 180);
  expect(bookProgress(book)).toMatchObject({ progress: 2 / 3, chapters: { a: 1, b: 0 }, completed: 1 });
});

it('для Курно предлагает существующую главу и карточку, без координат ответа', () => {
  const sources = askSources({ id: 'draw-cournot' }, 'before');
  expect(sources.map(({ chapter, section, title }) => [chapter, section, title])).toEqual([
    ['oligopoly', 'sec-2', 'Модель Курно: конкуренция объёмами'],
    ['oligopoly', 'sec-2', 'Реакция первой фирмы'],
  ]);
  expect(sources.map((s) => s.text).join(' ')).not.toMatch(/40[;,] 25/);
  expect(checkReferences('Вот ссылка https://example.com', sources, 'Дай ссылку')).not.toContain('example.com');
  expect(checkReferences('В главе 42', [], 'Дай ссылку')).toContain('не нашла проверенного источника');
});

it('данные электронного издания соответствуют существующим страницам и находят выделяемое место', () => {
  for (const [key, source] of Object.entries(READING_SOURCES)) {
    const [lesson, i] = key.split(':');
    expect(READINGS.find((r) => r.id === lesson).pages[Number(i)]).toBeDefined();
    expect(source.paragraphs[source.match].toLowerCase()).toContain(source.phrase);
    expect(source.paragraphs.length).toBeGreaterThan(1);
  }
});
