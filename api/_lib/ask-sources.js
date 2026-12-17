/* Ссылки выбирает сервер по структуре главы. Ни URL, ни текст цитаты модель не создаёт.
   В Onreza сервер собран в один файл и главы лежат рядом с ним. */
import { readFileSync, existsSync } from 'node:fs';
import { CHAPTER_BY_ID } from '../../src/textbook/toc.js';
import { parseChapter } from '../../src/textbook/markdown.js';
import { sectionsOf } from '../../src/textbook/sections.js';
import { DRAW_BY_ID } from '../../src/learn/draws.js';
import { GRAPH_BY_ID } from '../../src/learn/graphs.js';

const packaged = new URL('./chapters/', import.meta.url);
const dir = existsSync(packaged) ? packaged : new URL('../../src/textbook/chapters/', import.meta.url);
const cache = new Map();
const inline = (nodes) => nodes.map((n) => n.t === 'math' ? `$${n.v}$` : n.c ? inline(n.c) : n.v || n.label || '').join('');
const norm = (s) => s.toLowerCase().replace(/[^а-яёa-z0-9]+/gi, ' ').trim();

export function askSources(c, mode) {
  if (mode === 'grade' || mode === 'persona') return [];
  const special = DRAW_BY_ID[c.id] || GRAPH_BY_ID[c.id];
  const chapter = special?.unitId || c.chapterId || c.unit;
  if (!Object.hasOwn(CHAPTER_BY_ID, chapter)) return [];
  if (!cache.has(chapter)) {
    const file = new URL(`${chapter}.md`, dir);
    if (!existsSync(file)) return [];
    cache.set(chapter, sectionsOf(parseChapter(readFileSync(file, 'utf8'))));
  }
  const sections = cache.get(chapter);
  const section = special
    ? sections.find((s) => s.blocks.some((b) => b.type === 'idea' && b.chart === special.chart))
    : sections.find((s) => s.blocks.some((b) => b.id && (b.id === c.id || b.auto?.includes(c.id))))
      || sections.find((s) => s.blocks.some((b) => b.type === 'idea' && b.id === c.lessonId))
      || (mode === 'book' && c.text?.length >= 16 && sections.find((s) => s.blocks.some((b) => b.type === 'p' && norm(inline(b.inline)).includes(norm(c.text)))));
  if (!section) return [];

  // Только теоретический абзац, формула и карточка. Задания, примеры, ответы и графики с готовой точкой исключены.
  const refs = [];
  const base = { chapter, chapterTitle: CHAPTER_BY_ID[chapter].title, section: section.id };
  const allowed = (s) => mode !== 'before' || !c.correct || !(` ${norm(s)} `).includes(` ${norm(c.correct)} `);
  const first = section.blocks.findIndex((b) => b.type === 'p');
  if (first >= 0) {
    const formula = section.blocks[first + 1];
    const text = inline(section.blocks[first].inline) + (formula?.type === 'math' ? `\n$${formula.tex}$` : '');
    if (text.length <= 1200 && allowed(section.title + ' ' + text)) refs.push({ ...base, kind: 'section', title: section.title, text });
  }
  const ideas = section.blocks.filter((b) => b.type === 'idea' && b.text?.length);
  const at = section.blocks.findIndex((b) => b.id && (b.id === c.id || b.auto?.includes(c.id)));
  const step = special?.chart === 'cournot' ? ideas.find((b) => b.id === 'ol-i2-response')
    : special ? ideas.find((b) => b.chart === special.chart)
    : at >= 0 ? section.blocks.slice(0, at + 1).findLast((b) => b.type === 'idea')
    : ideas.find((b) => b.id === c.lessonId);
  if (step?.text?.length && step.title) {
    const lesson = section.blocks.slice(0, section.blocks.indexOf(step) + 1).findLast((b) => b.type === 'idea' && !b.inner);
    const text = inline(step.text);
    if (lesson && text.length <= 900 && allowed(step.title + ' ' + text)) {
      refs.push({ ...base, kind: 'lesson', lesson: lesson.id, lessonTitle: lesson.title, step: step.id, title: step.title, text });
    }
  }
  return refs;
}

export function sourcePrompt(sources) {
  return `Опирайся на проверенные фрагменты ниже. Ссылки приложит интерфейс. Не пиши URL, названия глав или номера уроков самостоятельно. Если в условии недостаёт данных или для решения нужно не данное в нём правило, прямо укажи, чего не хватает. Не утверждай, что задача неразрешима, если для неё достаточно правила из курса.
${sources.length ? sources.map((s) => `${s.title}\n${s.text}`).join('\n') : 'Проверенного фрагмента нет. Если просят источник, честно скажи, что подходящее место в курсе не найдено.'}`;
}

// Даже если модель проигнорировала инструкцию, ссылка на внешний сайт или выдуманный раздел не попадёт в чат.
export function checkReferences(text, sources, question) {
  const requested = /ссылк|где (?:прочитать|почитать|посмотреть|найти|это)|в как(?:ой|ом) (?:главе|уроке|разделе)/i.test(question);
  if ((requested && !sources.length) || /https?:\/\/|www\.|\/book\/|\]\(|(?:глава|урок|раздел|параграф)\s*№?\s*\d|§\s*\d/i.test(text)) {
    return sources.length ? 'Нашла подходящий материал в курсе. Откройте фрагмент под этим сообщением.' : 'Я не нашла проверенного источника в курсе для этого вопроса. Уточните, какое правило или условие вызывает сомнение.';
  }
  return text;
}
