/* ПУТЬ: юниты, уроки и упражнения. Юнит — глава учебника, урок — карточка новой идеи
   (:::idea) и упражнения после неё (:::ex) внутри раздела главы. К упражнениям, написанным
   руками, урок добирает собранные автоматически: из ловушек числовых задач — «выбор ответа»,
   из «верно или неверно» — то же одним касанием, из графических задач — «куда сдвинется?»,
   из параллельных вариантов — быстрый расчёт с новыми числами. «Собери цепочку» нет: порядок
   слов в цепочке проверял больше русский язык, чем экономику. Модуль чистый: его читают
   тесты; экраны — src/learn.jsx. */
import { LEVELS, UNIT_LEVEL } from '../textbook/levels.js';
import { CHAPTERS } from '../textbook/toc.js';
import { CHAPTER_BLOCKS, CHAPTER_SECTIONS, PROBLEMS } from '../textbook/content.js';
import { collectBlocks, parseInline, parseBlocks, checkAnswer, varyInstance } from '../textbook/markdown.js';
import { TEMPLATE_BY_ID, TEMPLATES, templatesOf, seeded, genVariant } from '../textbook/variants.js';
import { GLOSSARY } from '../textbook/glossary.js';
import { CAST } from './cast.js';
import { pathBlocks } from './money.js';
import { plural } from '../lib/plural.js';
import { walletYears, WALLET } from './wallet.js';
import { itemText } from './data.js';
import {
  LEVEL_BY_ID, levelOf, UNITS, UNIT_BY_ID, LESSONS, LESSON_BY_ID, pilotUnits, levelUnits, GAME_KINDS, LESSON_KIND, PRACTICE_MIN, PRACTICE_MAX, PRACTICE_PAD, LEVEL_REVIEW_SIZE, FIX_MIN, mistakeUnit, fixIds,
  fixDue, fixCount, canPractice, practiceIds, pathState, unitTitle, hydrateCourse,
} from './course-core.js';

// лёгкая часть курса — в course-core.js; отсюда она видна под прежними именами
export {
  LEVELS, UNIT_LEVEL, LEVEL_BY_ID, levelOf, UNITS, UNIT_BY_ID, LESSONS, LESSON_BY_ID, pilotUnits, levelUnits, GAME_KINDS, LESSON_KIND, PRACTICE_MIN, PRACTICE_MAX, PRACTICE_PAD, LEVEL_REVIEW_SIZE,
  FIX_MIN, mistakeUnit, fixIds, fixDue, fixCount, canPractice, practiceIds, pathState, unitTitle,
};

// сколько секунд на упражнение: одно касание — около десяти, расчёт и сборка — дольше
export const SECONDS = { choice: 12, gap: 12, tf: 10, shift: 12, news: 16, match: 22, sort: 22, calc: 28, tiles: 20, curve: 15, price: 18, point: 15, swipe: 60, rush: 60, wallet: 120, open: 30, domino: 35, exam: 45, data: 25, report: 40 };
export const IDEA_SECONDS = 25;
export const KIND_LABEL = {
  choice: 'Выбор ответа', gap: 'Заполните пропуск', tf: 'Верно или неверно', shift: 'Куда сдвинется?',
  news: 'Газета', match: 'Сопоставьте пары', sort: 'Разложите по корзинам', calc: 'Быстрый расчёт',
  tiles: 'Соберите определение', curve: 'Сдвиньте кривую', price: 'Найдите цену', point: 'Отметьте равновесие',
  swipe: 'Мини-игра', rush: 'Мини-игра на время', wallet: 'Сбереги кошелёк', open: 'Как бы вы поступили?', domino: 'Домино',
  exam: 'Задание экзамена', data: 'Данные', report: 'Проверьте отчёт',
};
/* Задание в формате ЕГЭ или ОГЭ (docs/mechanics.md, «Задания урока»): ответ — цифрами, как в бланке.
   Буквы пунктов соответствия — как на экзамене: А, Б, В, Г, Д, Е (без Ё и Й). */
export const EXAM_LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е'];
/* «Домино»: ученик сам выкладывает цепочку причин; неверное звено роняет домино с этого места,
   разбор — и он продолжает с верного места. Проверяется само, когда цепочка собрана: засчитано,
   если домино ни разу не упало. */
export const SELF_CHECK = ['domino'];
/* Открытый вопрос в конце истории: письменный ответ и разбор. Неверного ответа у него нет — он
   не идёт ни в ошибки, ни в повторение, ни в проверку юнита. */
export const OPEN_MIN = 15;
/* Мини-игра урока — одна, на минуту (на алмазном уровне — 45 секунд): карточки идут по кругу,
   пока не кончится время; засчитана — чистый счёт от восьми: верных минус ошибок
   (docs/mechanics.md, «Мини-игра — зачёт»). */
export const GAME_PASS = 8;
export const gameNet = (right, answered) => right - (answered - right);
// сколько ещё чистых верных нужно до зачёта (0 — зачёт есть)
export const gameLeft = (right, answered) => Math.max(0, GAME_PASS - gameNet(right, answered));
export const GAME_SECONDS = 60;
// каждая новость в игре — один раз; разобрали колоду раньше времени — секунды в запасе идут в очки
export const GAME_TIME_BONUS = 5;
export const timeBonus = (secondsLeft) => Math.max(0, Math.floor(secondsLeft)) * GAME_TIME_BONUS;
export const DIAMOND_GAME_SECONDS = 45;
/* Рынок из упражнений с графиком: Q_D = a − bP + dA, Q_S = c + dP + dC. Равновесие — где
   объёмы равны: P* = (a + dA − c − dC) / (b + d). */
export function equilibrium({ a, b, c, d, dA = 0, dC = 0 }) {
  const p = (a + dA - c - dC) / (b + d);
  return { p, q: a + dA - b * p };
}
export const qd = (m, p) => m.a + (m.dA || 0) - m.b * p;
export const qs = (m, p) => m.c + (m.dC || 0) + m.d * p;
// оси графика: цена от нуля до цены, при которой спрос исчезает; объём — с запасом на сдвиги
export const marketAxes = (m) => ({ pMax: Math.ceil((m.a + Math.max(0, m.dA || 0)) / m.b / 5) * 5 + 5, qMax: Math.ceil((m.a + 40) / 10) * 10 });
export const CURVE_STEP = 10;
/* «куда сдвинется?»: какой ползунок графика — какая кривая, как называть направления и
   какие стрелки рисовать на кнопках. Ключ ответа — буква кривой и знак: «D+», «Y-». */
const LR = { plus: 'вправо', minus: 'влево', up: '→', down: '←' };
export const SHIFT_CURVES = {
  'supply-demand': { D: { control: 'dA', label: 'Спрос', ...LR }, S: { control: 'dC', label: 'Предложение', ...LR } },
  // рынок труда (юнит «Биржа труда»): те же ползунки, свои названия кривых
  labor: { D: { control: 'dA', label: 'Спрос на труд', short: 'Спрос на труд', ...LR }, S: { control: 'dC', label: 'Предложение труда', short: 'Предложение', ...LR } },
  // вклад и копилка (юнит «Сберкасса»): процент поднимает линию вклада круче вверх
  /* процент — не сдвиг от нуля, а сама ставка: предпросмотр «↑» ставит её на максимум, «↓» — на ноль (жалоба ученика 16.11:
     «нажатие на вклад вверх ничего не меняет на графике» — прежде ставилось 10%, то есть ровно столько же) */
  // где выгоднее (юнит «Цены и покупки»): доставка поднимает линию базы, точка «одинаково» уезжает вправо
  shops: { B: { control: 'f', label: 'Линия оптовой базы', short: 'База', plus: 'выше', minus: 'ниже', up: '↑', down: '↓', preview: { '+': 'max', '-': 'min' } } },
  // своё дело: аренда поднимает линию расходов, цена делает линию выручки круче — точка безубыточности едет
  breakeven: {
    C: { control: 'F', label: 'Линия расходов', short: 'Расходы', plus: 'выше', minus: 'ниже', up: '↑', down: '↓', preview: { '+': 'max', '-': 'min' } },
    R: { control: 'P', label: 'Линия выручки', short: 'Выручка', plus: 'круче вверх', minus: 'положе', up: '↑', down: '↓', preview: { '+': 'max', '-': 'min' } },
  },
  savings: { V: { control: 'r', label: 'Линия вклада', short: 'Вклад', plus: 'круче вверх', minus: 'ниже', up: '↑', down: '↓', preview: { '+': 'max', '-': 'min' } } },
  ppf: {
    X: { control: 'tx', label: 'Конец КПВ на оси хлеба', short: 'Хлеб', plus: 'наружу', minus: 'внутрь', up: '→', down: '←' },
    Y: { control: 'ty', label: 'Конец КПВ на оси станков', short: 'Станки', plus: 'наружу', minus: 'внутрь', up: '↑', down: '↓' },
  },
};
const curveOf = (chart, key) => SHIFT_CURVES[chart][key[0]];
export const shiftLabel = (chart, key) => { const c = curveOf(chart, key); return `${c.label} ${key[1] === '+' ? c.plus : c.minus}`; };
// надпись на кнопке: «Спрос →», «← Спрос», «Станки ↑»
export const shiftButton = (chart, key) => {
  const c = curveOf(chart, key); const name = c.short || c.label;
  return key[1] === '+' ? `${name} ${c.up}` : c.down === '←' ? `← ${name}` : `${name} ${c.down}`;
};
export const shiftChoices = (chart) => Object.keys(SHIFT_CURVES[chart]).flatMap((k) => [`${k}+`, `${k}-`]);

const fmt = (x) => String(Math.round(x * 100) / 100).replace('.', ',').replace('-', '−');
/* единица-существительное согласуется с числом: «3 пирога», но «12 пирогов» и «0,33 пирога»
   (в задачах учебника она записана одной формой — для ответа) */
const NOUN_FORMS = [['пирог', 'пирога', 'пирогов'], ['станок', 'станка', 'станков'], ['раз', 'раза', 'раз'], ['фирма', 'фирмы', 'фирм'], ['цена', 'цены', 'цен'], ['квартира', 'квартиры', 'квартир']];
const agreeUnit = (x, unit) => {
  const forms = NOUN_FORMS.find((f) => f.includes(unit));
  if (!forms) return unit;
  return Number.isInteger(x) ? plural(Math.abs(x), forms[0], forms[1], forms[2]) : forms[1];
};
const withUnit = (x, unit) => `${fmt(x)}${unit ? ` ${agreeUnit(x, unit)}` : ''}`;
const text = (s) => parseInline(s);

/* ------------------------------ ЮНИТЫ И УРОКИ ------------------------------ */
function sectionOf(chapterId, block) {
  const s = (CHAPTER_SECTIONS[chapterId] || []).find((x) => collectBlocks(x.blocks, (b) => b === block).length);
  return s ? s.id : null;
}

// автоупражнения из задач главы: на Пути — в кронах и с героями (src/learn/money.js)
const fromProblem = (pid) => pathBlocks(fromProblemRaw(pid));
function fromProblemRaw(pid) {
  const p = PROBLEMS[pid];
  if (!p) throw new Error(`Нет задачи ${pid}`);
  const b = p.block;
  const base = { id: `auto:${pid}`, source: pid, prompt: b.statement, explain: b.solution };
  if (b.kind === 'number' && b.parts.length === 1) {
    const pt = b.parts[0];
    if ((b.traps || []).length) {
      const correct = withUnit(pt.answer, pt.unit);
      const seen = new Set([correct]);
      const wrong = b.traps.map((tr) => ({ raw: withUnit(tr.value, pt.unit), why: tr.text })).filter((o) => !seen.has(o.raw) && seen.add(o.raw));
      return { ...base, kind: 'choice', options: [{ raw: correct, correct: true, why: null }, ...wrong.map((o) => ({ ...o, correct: false }))].map((o) => ({ ...o, text: text(o.raw) })) };
    }
    return { ...base, kind: 'calc', answer: pt.answer, tol: pt.tol, unit: pt.unit, traps: [] };
  }
  // «Верно или неверно? Объясните.» — на Пути объяснять нечем: две кнопки, разбор — после ответа
  if (b.kind === 'truefalse') {
    const prompt = JSON.parse(JSON.stringify(b.statement), (k, v) => (k === 'v' && typeof v === 'string' ? v.replace(/\s*Объясните(?: почему)?[.!]?/g, '') : v));
    return { ...base, prompt, kind: 'tf', answer: b.answer, wrongWhy: (b.traps || []).map((t) => t.text)[0] || null };
  }
  if (b.kind === 'graph' && SHIFT_CURVES[b.chart]) {
    const curves = SHIFT_CURVES[b.chart];
    const [control, value] = Object.entries(b.reference)[0];
    const curve = Object.keys(curves).find((k) => curves[k].control === control);
    const answer = `${curve}${value > 0 ? '+' : '-'}`;
    const traps = (b.traps || []).flatMap((t) => { const c = Object.keys(curves).find((k) => curves[k].control === t.control); return c ? ['+', '-'].map((d) => ({ key: `${c}${d}`, why: t.text })) : []; })
      .filter((t) => t.key !== answer);
    // в учебнике кривую двигают ползунком, здесь — одним касанием по стрелке
    const prompt = [...JSON.parse(JSON.stringify(b.statement), (k, v) => (k === 'v' && typeof v === 'string' ? v.replace(/\s*Сдвиньте[^.]*\./g, '') : v)),
      ...parseBlocks('Какая кривая сдвинется и куда?')];
    return { ...base, prompt, kind: 'shift', chart: b.chart, chartAttrs: b.attrs, answer, choices: shiftChoices(b.chart), traps };
  }
  throw new Error(`Задачу ${pid} нельзя превратить в упражнение`);
}
// руками написанное упражнение → общий вид
function fromBlock(b) {
  const e = { id: b.id, kind: b.kind, prompt: b.prompt, explain: b.explain, ...(b.context ? { context: b.context } : {}) };
  switch (b.kind) {
    case 'choice': case 'gap': return { ...e, options: b.options };
    case 'tf': return { ...e, answer: b.answer, wrongWhy: null };
    case 'match': return { ...e, pairs: b.pairs };
    case 'sort': return { ...e, bins: b.bins, items: b.items };
    case 'exam': return { ...e, test: b.test, no: b.no, form: b.form, ...(b.form === 'match' ? { bins: b.bins, items: b.items } : { options: b.options }),
      ...(b.data ? { data: b.data, view: b.view, title: b.title, vunit: b.vunit, note: b.note, ...(b.from != null ? { from: b.from } : {}) } : {}) };
    case 'calc': return b.variant ? { ...e, variant: b.variant } : { ...e, answer: b.answer, tol: b.tol, unit: b.unit, traps: b.traps, ...(b.units ? { units: b.units } : {}), ...(b.source ? { source: b.source } : {}), ...(b.vary ? { vary: b.vary } : {}) };
    case 'shift': return { ...e, chart: b.chart, chartAttrs: b.chartAttrs, answer: b.answer, choices: b.choices || shiftChoices(b.chart), traps: b.traps, ...(b.to != null ? { to: b.to } : {}) };
    case 'news': return { ...e, headline: b.headline, vars: b.vars, expect: b.expect };
    case 'tiles': return { ...e, solution: b.solution, extra: b.extra, ...(b.orders ? { orders: b.orders } : {}) };
    case 'curve': return { ...e, market: b.market, answer: b.answer, only: b.only, traps: b.traps, ...(b.names ? { names: b.names } : {}) };
    case 'price': return { ...e, market: b.market, start: b.start, ...(b.names ? { names: b.names } : {}) };
    case 'point': return { ...e, market: b.market, ...(b.names ? { names: b.names } : {}) };
    case 'open': return e;
    case 'report': return { ...e, title: b.title, rows: b.ledger };
    case 'domino': return { ...e, headline: b.headline, scene: b.scene, links: b.links, decoys: b.decoys };
    case 'data': return { ...e, data: b.data, view: b.view, ask: b.ask, title: b.title, vunit: b.vunit, note: b.note, ...(b.from != null ? { from: b.from } : {}),
      ...(b.ask === 'choice' ? { options: b.options } : { answer: b.answer, traps: b.traps || [], ...(b.ask === 'number' ? { tol: b.tol, unit: b.unit, ...(b.units ? { units: b.units } : {}) } : {}) }) };
    default: throw new Error(b.kind);
  }
}
// мини-игра → упражнение со своим счётом; chart — график, который меняют карточки
function fromGame(g) {
  return { id: g.id, kind: g.kind, title: g.title, prompt: g.prompt, explain: null, game: true, items: g.items, labels: g.labels, seconds: g.seconds || GAME_SECONDS,
    chart: g.chart || null, ...(g.market ? { market: g.market } : {}), ...(g.names ? { names: g.names } : {}) };
}
/* «Слова»: упражнения из слов урока — определение из плиток (первые три слова), пары «термин —
   определение» на время (по четыре) и «какой это термин?» для остальных. Плитки размечает автор
   («/» в определении) так, чтобы другого верного порядка не было, а если он есть — указывает его
   после «~»; лишние плитки — первые две плитки определения соседнего слова. */
const pairsOf = (textStr) => { const w = textStr.split(/\s+/); const out = []; for (let k = 0; k < w.length; k += 2) out.push(w.slice(k, k + 2).join(' ')); return out; };
const termName = (id) => { if (!GLOSSARY[id]) throw new Error(`Нет термина ${id} в словаре`); return GLOSSARY[id].title; };
function wordsExercises(lessonId, terms) {
  const out = [];
  const wordsOf = (x) => new Set(x.toLowerCase().split(/[\s,]+/).filter(Boolean));
  terms.slice(0, 3).forEach((t, k) => {
    // лишние плитки — из определения, где нет ни одного слова верного: иначе из плиток
    // можно собрать второе правдоподобное определение
    const own = wordsOf(t.text);
    const other = terms.slice(k + 1).concat(terms.slice(0, k)).find((o) => ![...wordsOf(o.text)].some((w) => own.has(w)));
    if (!other) throw new Error(`Для плиток «${t.term}» нет слова без общих слов`);
    if (!t.tiles) throw new Error(`Плитки «${t.term}»: разметьте определение «/» (${lessonId})`);
    const extra = (other.tiles || pairsOf(other.text)).slice(0, 2);
    // «≈» — равносильное определение с лишней плиткой: каждая его плитка должна быть среди плиток задания
    (t.also || []).forEach((o) => { const bad = o.find((x) => !t.tiles.includes(x) && !extra.includes(x)); if (bad) throw new Error(`Плитки «${t.term}»: «${bad}» после «≈» — нет среди плиток задания (${lessonId})`); });
    out.push({ id: `${lessonId}:tiles:${t.term}`, kind: 'tiles', prompt: parseBlocks(`Соберите из плиток определение: **${termName(t.term)}**.`), explain: null,
      solution: t.tiles, extra, ...(t.orders || t.also ? { orders: [...(t.orders || []), ...(t.also || [])] } : {}) });
  });
  for (let k = 0; k + 4 <= terms.length; k += 4) {
    const group = terms.slice(k, k + 4).map((t) => termName(t.term));
    out.push({ id: `${lessonId}:pairs:${k / 4}`, kind: 'match', seconds: 40, prompt: parseBlocks(`Соедините с определениями: ${group.join(', ')} — на время, 40 секунд.`), explain: null,
      pairs: terms.slice(k, k + 4).map((t) => [{ raw: termName(t.term), text: text(termName(t.term)) }, { raw: t.text, text: text(t.text) }]) });
  }
  terms.slice(3).forEach((t, k) => {
    const others = terms.filter((x) => x !== t).slice(k % 3, (k % 3) + 3);
    out.push({ id: `${lessonId}:which:${t.term}`, kind: 'choice', prompt: parseBlocks(`Какой это термин: «${t.text}»?`), explain: null,
      options: [{ raw: termName(t.term), text: text(termName(t.term)), correct: true, why: null }, ...others.map((o) => ({ raw: termName(o.term), text: text(termName(o.term)), correct: false, why: null }))] });
  });
  return out;
}

/* Уроки юнита: у каждого карточка идеи и упражнения — свои и автоматические (из задач,
   названных в auto, и параллельных вариантов из variants). Шаги со словом diamond и всё после
   них — алмазный уровень урока: их видно только при повторном, усложнённом прохождении. */
/* Виды уроков (LESSON_KIND): «Знакомство», «История», «Слушай» — шаги (первая карточка урока и
   карточки more), после каждого шага — вопрос; «Итоги юнита» — пункты-карточки подряд, потом
   тест по юниту; «Практика» — только упражнения; «Слова» — карточки слов, потом упражнения из
   них; «Мини-игра» — раунды :::round; «Повторение» — упражнения юнита, ошибки первыми. */
const STEP_KINDS = ['intro', 'story', 'listen', 'summary'];
function lessonsOf(chapterId) {
  const blocks = CHAPTER_BLOCKS[chapterId];
  if (!blocks) return [];
  const seq = collectBlocks(blocks, (b) => b.type === 'idea' || b.type === 'ex' || b.type === 'round');
  const out = [];
  // упражнение после алмазного шага — тоже алмазное
  const push = (cur, e) => cur.exercises.push(cur.diamond ? { ...e, diamond: true } : e);
  const addAuto = (cur, b) => {
    b.auto.forEach((pid) => push(cur, fromProblem(pid)));
    b.variants.forEach((v) => { if (!TEMPLATE_BY_ID[v]) throw new Error(`Нет варианта ${v}`); push(cur, { id: `var:${v}`, kind: 'calc', variant: v }); });
  };
  seq.forEach((b) => {
    if (b.type === 'idea' && b.inner) {
      // следующий шаг урока — перед упражнением, которое идёт следом
      if (!out.length) throw new Error(`Карточка ${b.id} раньше первого урока`);
      const cur = out[out.length - 1];
      if (b.who && !CAST[b.who]) throw new Error(`Нет героя ${b.who} (${b.id})`);
      if (cur.diamond && !b.diamond) throw new Error(`Обычный шаг ${b.id} после алмазного: алмазные шаги — в конце урока`);
      if (b.diamond) cur.diamond = true;
      // «Откройте сами» — первым шагом урока, до карточки-идеи: сначала ученик пробует сам, потом ему объясняют
      if (b.discover) {
        if (cur.kind !== 'intro' || cur.exercises.length || cur.inner.length !== 1) throw new Error(`Шаг «Откройте сами» ${b.id} — сразу после первой карточки «Знакомства»`);
        cur.inner.unshift({ at: 0, idea: b, discover: true });
        return;
      }
      cur.inner.push({ at: cur.exercises.length, idea: b, ...(b.diamond ? { diamond: true } : {}) });
      addAuto(cur, b);
    } else if (b.type === 'idea') {
      if (b.who && !CAST[b.who]) throw new Error(`Нет героя ${b.who} (${b.id})`);
      out.push({ id: b.id, unitId: chapterId, no: out.length + 1, title: b.title, kind: b.kind, idea: b, section: sectionOf(chapterId, b), exercises: [], hard: b.hard || [],
        inner: STEP_KINDS.includes(b.kind) ? [{ at: 0, idea: b }] : [], terms: b.terms || null });
      const cur = out[out.length - 1];
      if (b.kind === 'words') {
        if (!b.terms || b.terms.length < 4) throw new Error(`В уроке «Слова» ${b.id} меньше четырёх слов`);
        wordsExercises(b.id, b.terms).forEach((e) => cur.exercises.push(e));
      }
      addAuto(cur, b);
    } else if (out.length) {
      const cur = out[out.length - 1];
      if (b.type === 'ex') push(cur, fromBlock(b));
      else cur.exercises.push(fromGame(b));
    }
  });
  out.forEach((l) => { delete l.diamond; });
  /* вопрос «Истории» без её шага непонятен («Маша двигает цену…»): вне урока — во вступительном
     тесте, проверке юнита, повторении — перед условием встаёт шаг, после которого он шёл */
  out.filter((l) => l.kind === 'story').forEach((l) => {
    l.exercises = l.exercises.map((e, k) => {
      if (e.context) return e;
      const step = l.inner.filter((c) => c.at <= k).pop();
      return step ? { ...e, context: step.idea.text } : e;
    });
  });
  return out;
}

/* УРОВНИ: юниты Пути разбиты на пять ступеней, от терминов до полноценного анализа. Путь идёт
   по уровням, внутри уровня — по порядку глав учебника. Сами уровни — в src/textbook/levels.js:
   по ним же сгруппировано оглавление учебника. */
/* Юниты и уроки живут в лёгком ядре (course-core.js): Путь рисуется по указателю курса, собранному при сборке,
   без текстов глав. Здесь, в тяжёлой части, уроки собираются из глав целиком и дополняют те же объекты:
   упражнения, шаги, слова появляются у урока, когда этот файл загрузился (перед уроком, учебником, проверкой). */
const levelRank = (id) => LEVELS.findIndex((l) => l.id === (UNIT_LEVEL[id] || 'pro'));
hydrateCourse(CHAPTERS.map((c, k) => ({ id: c.id, title: c.title, part: c.part, ready: c.status === 'ready', lessons: lessonsOf(c.id), level: UNIT_LEVEL[c.id] || 'pro', order: k }))
  .sort((a, b) => levelRank(a.id) - levelRank(b.id) || a.order - b.order));
export const EXERCISES = Object.fromEntries(LESSONS.flatMap((l) => l.exercises.map((e) => [e.id, { ...e, lesson: l.id, unitId: l.unitId }])));

/* ------------------------------ ЭКЗЕМПЛЯР УПРАЖНЕНИЯ ------------------------------
   То, что видит ученик: варианты перемешаны, у расчёта по варианту — новые числа. */
function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
let uidSeq = 0;
/* Вариант из нескольких пунктов на Пути спрашивает только первый: пункты «б)», «в)…» и их разбор
   убираем, у «а)» снимаем букву — иначе ученик видит два вопроса, а проверяется один. */
export const firstPart = (text, parts = 1) => (parts < 2 ? text : String(text).split('\n\n')
  .filter((para) => !/^[б-е]\)\s/.test(para.trim())).map((para) => para.replace(/^(\s*)а\)\s*/, '$1')).join('\n\n'));
/* Вопрос из «Слушай» вне эфира (повторение, практика, проверка, повтор после ошибки): сначала — что
   прозвучало. Но если вопрос и сам называет все числа эфира — не повторяем их второй строкой подряд. */
const nums = (t) => new Set(JSON.stringify(t || '').match(/\d+(?:[.,]\d+)?/g) || []);
export const promptSaysContext = (ex) => {
  const c = nums(ex.context);
  const p = nums(ex.prompt);
  return c.size > 0 && [...c].every((n) => p.has(n));
};
const outOfAir = (ex, extra) => !!(ex.context && (extra.review || extra.practice || extra.check || extra.weak || extra.outside))
  && !promptSaysContext(ex);
export function instantiate(ex, rand = Math.random, extra = {}) {
  const prompt = outOfAir(ex, extra) ? [{ type: 'p', inline: ex.context }, ...ex.prompt] : ex.prompt;
  const base = { uid: `u${uidSeq += 1}`, id: ex.id, kind: ex.kind, lesson: ex.lesson, unitId: ex.unitId, prompt, explain: ex.explain || null, seconds: SECONDS[ex.kind], ...extra };
  switch (ex.kind) {
    case 'choice': case 'gap':
      return { ...base, options: shuffle(ex.options.map((o, k) => ({ key: `o${k}`, text: o.text, raw: o.raw, correct: o.correct, why: o.why })), rand) };
    case 'tf': return { ...base, answer: ex.answer, wrongWhy: ex.wrongWhy || null };
    case 'match': {
      const pairs = ex.pairs.map(([l, r], k) => ({ key: `p${k}`, left: l, right: r }));
      return { ...base, ...(ex.seconds ? { timer: ex.seconds } : {}), left: shuffle(pairs.map((p) => ({ key: p.key, text: p.left.text, raw: p.left.raw })), rand), right: shuffle(pairs.map((p) => ({ key: p.key, text: p.right.text, raw: p.right.raw })), rand) };
    }
    case 'sort': return { ...base, bins: ex.bins, items: shuffle(ex.items.map((it, k) => ({ key: `s${k}`, text: it.text, raw: it.raw, bin: it.bin })), rand) };
    // строки отчёта — по порядку статей (отчёт читают сверху вниз), не перемешаны
    case 'report': return { ...base, title: ex.title, rows: ex.rows.map((r, k) => ({ key: `r${k}`, ...r })) };
    // пункты перемешаны и пронумерованы заново — ответ цифрами не заучить
    case 'exam': {
      // задание 9 ЕГЭ и 12 ОГЭ: диаграмма или таблица над пунктами (рисунок «Данных», без касания)
      const fig = ex.data ? { data: ex.data, view: ex.view, ask: 'view', title: ex.title, vunit: ex.vunit, note: ex.note, ...(ex.from != null ? { from: ex.from } : {}) } : {};
      return ex.form === 'match'
        ? { ...base, test: ex.test, no: ex.no, form: 'match', bins: ex.bins, items: shuffle(ex.items.map((it, k) => ({ key: `e${k}`, text: it.text, raw: it.raw, bin: it.bin })), rand), ...fig }
        : { ...base, test: ex.test, no: ex.no, form: ex.form, options: shuffle(ex.options.map((o, k) => ({ key: `e${k}`, text: o.text, raw: o.raw, correct: o.correct, why: o.why })), rand), ...fig };
    }
    case 'calc': {
      if (ex.variant) {
        const tpl = TEMPLATE_BY_ID[ex.variant];
        const v = genVariant(tpl, seeded(Math.floor(rand() * 2 ** 31) + 1));
        const pt = v.parts[0];
        return { ...base, variant: ex.variant, source: tpl.source, prompt: parseBlocks(firstPart(v.statement, v.parts.length)), explain: parseBlocks(firstPart(v.solution, v.parts.length)), answer: pt.answer, tol: pt.tol != null ? pt.tol : null, unit: pt.unit || '', ...(pt.units ? { units: pt.units } : {}),
          traps: v.traps.filter((t) => t.part === 0).map((t) => ({ value: t.value, why: text(t.text) })) };
      }
      // расчёт с параметрами: в повторах (renumber) — те же условия с новыми числами
      if (ex.vary && extra.renumber) {
        const r = varyInstance(ex.vary, seeded(Math.floor(rand() * 2 ** 31) + 1));
        const pr = outOfAir(ex, extra) ? [{ type: 'p', inline: ex.context }, ...r.prompt] : r.prompt;
        return { ...base, prompt: pr, explain: r.explain || null, answer: r.answer, tol: r.tol, unit: r.unit, ...(r.units ? { units: r.units } : {}), traps: r.traps || [], vars: r.vars };
      }
      return { ...base, answer: ex.answer, tol: ex.tol, unit: ex.unit, ...(ex.units ? { units: ex.units } : {}), traps: ex.traps || [] };
    }
    case 'shift': return { ...base, chart: ex.chart, chartAttrs: ex.chartAttrs, answer: ex.answer, choices: ex.choices.map((key) => ({ key, label: shiftLabel(ex.chart, key), button: shiftButton(ex.chart, key) })), traps: ex.traps || [], ...(ex.to != null ? { to: ex.to } : {}) };
    case 'news': return { ...base, headline: ex.headline, vars: ex.vars, expect: ex.expect };
    case 'tiles': {
      const sol = ex.solution.map((t, k) => ({ key: `t${k}`, text: t }));
      const extra = ex.extra.map((t, k) => ({ key: `x${k}`, text: t }));
      // верный ответ сверяем текстом: подходит и другой порядок, названный автором
      const answers = [ex.solution, ...(ex.orders || [])].map((o) => o.join(' '));
      return { ...base, tiles: shuffle([...sol, ...extra], rand), solution: sol.map((t) => t.key), answers };
    }
    case 'curve': return { ...base, market: ex.market, answer: ex.answer, only: ex.only || null, traps: ex.traps || [], step: CURVE_STEP, ...(ex.names ? { names: ex.names } : {}) };
    case 'price': { const eq = equilibrium(ex.market); return { ...base, market: ex.market, start: ex.start, answer: Math.round(eq.p * 100) / 100, ...(ex.names ? { names: ex.names } : {}) }; }
    case 'point': { const eq = equilibrium(ex.market); return { ...base, market: ex.market, answer: { q: eq.q, p: eq.p }, ...(ex.names ? { names: ex.names } : {}) }; }
    case 'open': return { ...base, noRetry: true };
    case 'domino': {
      const links = ex.links.map((l, k) => ({ key: `l${k}`, text: l.text, raw: l.raw, effects: l.effects, link: k }));
      const decoys = ex.decoys.map((d, k) => ({ key: `f${k}`, text: d.text, raw: d.raw, why: d.why, link: null }));
      return { ...base, headline: ex.headline, scene: ex.scene, chain: links.map((l) => l.key), deck: shuffle([...links, ...decoys], rand) };
    }
    // «Данные»: таблица или диаграмма и ответ — касанием, числом или выбором вывода (src/learn/data.js)
    case 'data': {
      const d = { ...base, data: ex.data, view: ex.view, ask: ex.ask, title: ex.title || '', vunit: ex.vunit || '', note: ex.note || '', ...(ex.from != null ? { from: ex.from } : {}) };
      if (ex.ask === 'choice') return { ...d, options: shuffle(ex.options.map((o, k) => ({ key: `o${k}`, text: o.text, raw: o.raw, correct: o.correct, why: o.why })), rand) };
      if (ex.ask === 'number') return { ...d, answer: ex.answer, tol: ex.tol, unit: ex.unit, ...(ex.units ? { units: ex.units } : {}), traps: ex.traps || [] };
      return { ...d, answer: ex.answer, traps: ex.traps || [] };
    }
    // «Сбереги кошелёк»: пять лет — новость, прогноз и ставка — подбираются под этот экземпляр
    case 'wallet':
      return { ...base, title: ex.title, years: walletYears(ex.items.map((it, k) => ({ key: `g${k}`, text: it.text, raw: it.raw, level: it.level })), rand) };
    case 'swipe': case 'rush':
      return { ...base, title: ex.title, labels: ex.labels, seconds: extra.seconds || ex.seconds || SECONDS[ex.kind], chart: ex.chart || null, ...(ex.market ? { market: ex.market } : {}), ...(ex.names ? { names: ex.names } : {}),
        items: shuffle(ex.items.map((it, k) => ({ key: `g${k}`, text: it.text, raw: it.raw, side: it.side, effect: it.effect || null })), rand) };
    default: throw new Error(ex.kind);
  }
}

/* ------------------------------ ПРОВЕРКА ОТВЕТА ------------------------------
   Возвращает { ok, why } — why: объяснение выбранной ошибки (ловушки), если оно есть. */
const trapTol = (tol, v) => Math.max(tol || 0, 0.01 * Math.abs(v));
export function check(inst, resp) {
  switch (inst.kind) {
    case 'choice': case 'gap': {
      const o = inst.options.find((x) => x.key === resp);
      return { ok: !!(o && o.correct), why: o && !o.correct ? o.why : null };
    }
    case 'tf': return { ok: resp === inst.answer, why: resp !== inst.answer ? inst.wrongWhy : null };
    case 'match': return { ok: !!resp && inst.left.every((l) => resp[l.key] === l.key), why: null };
    case 'sort': return { ok: !!resp && inst.items.every((it) => resp[it.key] === it.bin), why: null };
    // верно — отмечены ровно строки с ошибками
    case 'report': {
      const marked = new Set(Object.keys(resp || {}).filter((k) => resp[k]));
      const wrong = inst.rows.filter((r) => r.fix);
      const missed = wrong.filter((r) => !marked.has(r.key)); const extra = inst.rows.filter((r) => !r.fix && marked.has(r.key));
      const ok = !missed.length && !extra.length;
      const name = (r) => `«${r.raw}»`;
      return { ok, why: ok ? null : text([missed.length ? `Ошибка осталась: ${missed.map(name).join(', ')}.` : '', extra.length ? `Здесь всё верно: ${extra.map(name).join(', ')}.` : ''].filter(Boolean).join(' ')) };
    }
    case 'exam': return checkExam(inst, resp);
    case 'calc': {
      const r = checkAnswer(resp, inst.answer, inst.tol, inst.unit);
      if (r.ok) return { ok: true, why: null };
      const tr = r.value != null && inst.traps.find((t) => Math.abs(r.value - t.value) <= trapTol(inst.tol, t.value));
      return { ok: false, why: tr ? tr.why : null, empty: r.value == null };
    }
    case 'shift': {
      const tr = inst.traps.find((t) => t.key === resp);
      return { ok: resp === inst.answer, why: resp !== inst.answer && tr ? tr.why : null };
    }
    case 'news': return { ok: !!resp && inst.vars.every((v) => resp[v.key] === inst.expect[v.key]), why: null };
    case 'tiles': {
      const said = Array.isArray(resp) ? resp.map((k) => (inst.tiles.find((t) => t.key === k) || {}).text).join(' ') : '';
      // у урока, сохранённого до появления answers, — только порядок автора
      const answers = inst.answers || [inst.solution.map((k) => (inst.tiles.find((t) => t.key === k) || {}).text).join(' ')];
      return { ok: answers.includes(said), why: null };
    }
    case 'curve': {
      // сдвинуть нужно одну кривую и в нужную сторону; вторая остаётся на месте
      const moved = ['D', 'S'].filter((k) => resp && resp[k]);
      const key = moved.length === 1 ? `${moved[0]}${resp[moved[0]] > 0 ? '+' : '-'}` : null;
      const tr = key && inst.traps.find((t) => t.key === key);
      return { ok: key === inst.answer, why: key !== inst.answer && tr ? tr.why : null };
    }
    case 'price': {
      const p = Number(resp);
      if (Math.abs(p - inst.answer) < 1e-9) return { ok: true, why: null };
      const gap = Math.round(Math.abs(qd(inst.market, p) - qs(inst.market, p)));
      return { ok: false, why: text(p < inst.answer ? `При цене ${fmt(p)} покупатели хотят на ${gap} больше, чем продают: дефицит — цену надо поднять.` : `При цене ${fmt(p)} продают на ${gap} больше, чем покупают: избыток — цену надо снизить.`) };
    }
    case 'point': {
      const ax = marketAxes(inst.market);
      const ok = !!resp && Math.abs(resp.q - inst.answer.q) <= ax.qMax * 0.06 && Math.abs(resp.p - inst.answer.p) <= ax.pMax * 0.06;
      return { ok, why: ok ? null : text('Равновесие — там, где кривые пересекаются: объём спроса равен объёму предложения.') };
    }
    case 'swipe': case 'rush': case 'wallet': return { ok: gameOk(inst, resp), why: null };
    // «Данные»: число — как расчёт, вывод — как выбор, касание — элемент данных и ловушка его «почему»
    case 'data': {
      if (inst.ask === 'choice') return check({ ...inst, kind: 'choice' }, resp);
      if (inst.ask === 'number') return check({ ...inst, kind: 'calc' }, resp);
      const tr = (inst.traps || []).find((t) => t.key === resp);
      return { ok: resp === inst.answer, why: resp !== inst.answer && tr ? tr.why : null };
    }
    // открытый вопрос: любой продуманный ответ засчитан, дальше — разбор
    // пропуск — не ошибка: у открытого вопроса неверного ответа нет, разбор откроется и так
    case 'open': return resp && resp.skip ? { ok: true, why: null, skipped: true } : { ok: String(resp || '').trim().length >= OPEN_MIN, why: null };
    /* домино собрано — задание выполнено; падения — честно в разборе, а с первого раза оно не засчитано
       (partial). Красная плашка «Правильно: …» с той же цепочкой, что ученик уже собрал, путала
       (жалоба mvrcxjt8: «всё серое, как будто снова ошибся») */
    case 'domino': {
      const falls = resp && resp.falls ? resp.falls.length : 0;
      const ok = !!(resp && resp.done);
      return { ok, partial: ok && falls > 0, why: ok && falls ? text(`Домино падало ${falls} ${falls % 10 === 1 && falls % 100 !== 11 ? 'раз' : 'раза'} — поэтому с первого раза не засчитано. Каждое звено должно прямо следовать из предыдущего.`) : null };
    }
    default: return { ok: false, why: null };
  }
}
// мини-игра засчитана: верных минус ошибок — не меньше восьми; в «Сбереги кошелёк» — лучший выбор хотя бы в четырёх годах из пяти
export function gameOk(inst, resp) {
  if (!resp || !resp.done) return false;
  return gameNeed(inst.kind, resp.right, resp.answered) === 0;
}
// сколько ещё нужно до зачёта игры этого вида (0 — зачёт есть)
export const gameNeed = (kind, right, answered) => (kind === 'wallet' ? Math.max(0, WALLET.pass - right) : gameLeft(right, answered));
// правило зачёта игры словами
export const gameRule = (kind) => (kind === 'wallet' ? `лучший выбор — хотя бы в ${WALLET.pass} годах из ${WALLET.years}` : `верных на ${GAME_PASS} больше, чем ошибок`);
/* Очки игры: за верный ответ — 10 × множитель серии (каждые три верных подряд — ещё +1, не
   больше ×4); ошибка серию обнуляет. */
export const comboOf = (streakNow) => Math.min(4, 1 + Math.floor(streakNow / 3));
export function gameScore(answers) {
  let run = 0; let score = 0; let best = 0;
  answers.forEach((ok) => { if (ok) { run += 1; score += 10 * comboOf(run - 1); best = Math.max(best, run); } else run = 0; });
  return { score, bestRun: best };
}
/* Задание экзамена: ошибки — как в бланке. «Верные суждения»: каждый лишний или пропущенный пункт —
   ошибка; соответствие — каждая неверная буква. Баллы ЕГЭ: 0 ошибок — 2, одна — 1, больше — 0. */
export function examErrors(inst, resp) {
  if (inst.form === 'one') return inst.options.find((o) => o.key === resp && o.correct) ? 0 : 1;
  if (inst.form === 'match') return inst.items.filter((it) => !resp || resp[it.key] !== it.bin).length;
  const sel = new Set(Array.isArray(resp) ? resp : []);
  return inst.options.filter((o) => o.correct !== sel.has(o.key)).length;
}
export const examPoints = (inst, resp) => (inst.form === 'one' ? (examErrors(inst, resp) ? 0 : 1) : Math.max(0, 2 - examErrors(inst, resp)));
function checkExam(inst, resp) {
  const err = examErrors(inst, resp);
  if (!err) return { ok: true, why: null };
  const num = (o) => inst.options.indexOf(o) + 1;
  // разбор — размеченный текст: сколько баллов на экзамене, и у ошибочно отмеченного пункта — его «почему»
  const nodes = [];
  if (inst.form !== 'one') nodes.push(...text(err === 1 ? 'Одна ошибка — на экзамене это 1 балл из 2.' : `Ошибок: ${err} — на экзамене это 0 баллов.`));
  if (inst.form === 'pick') inst.options.filter((o) => !o.correct && (resp || []).includes(o.key) && o.why).forEach((o) => nodes.push(...text(` Пункт ${num(o)}: `), ...o.why));
  if (inst.form === 'one') { const o = inst.options.find((x) => x.key === resp); if (o && o.why) nodes.push(...o.why); }
  return { ok: false, why: nodes.length ? nodes : null };
}
// ответ заполнен настолько, что можно нажать «Проверить»
export function ready(inst, resp) {
  if (resp == null) return false;
  switch (inst.kind) {
    case 'exam': return inst.form === 'match' ? Object.keys(resp).length === inst.items.length : inst.form === 'one' ? !!resp : Array.isArray(resp) && resp.length > 0;
    case 'match': return Object.keys(resp).length === inst.left.length;
    case 'sort': return Object.keys(resp).length === inst.items.length;
    case 'report': return Object.values(resp).some(Boolean);
    case 'news': return inst.vars.every((v) => resp[v.key]);
    case 'calc': return String(resp).trim().length > 0;
    case 'data': return inst.ask === 'number' ? String(resp).trim().length > 0 : !!resp;
    case 'tiles': return Array.isArray(resp) && resp.length > 0;
    case 'curve': return !!(resp.D || resp.S);
    case 'point': return Number.isFinite(resp.q) && Number.isFinite(resp.p);
    case 'swipe': case 'rush': case 'wallet': return !!resp.done;
    case 'open': return String(resp).trim().length >= OPEN_MIN;
    case 'domino': return !!resp.done;
    default: return true;
  }
}
// правильный ответ словами — для красной плашки
/* Формула строкой — для «Правильно: …» и сообщений об ошибке: без TeX-разметки, которую ученик
   увидел бы как «0{,}3» или «\\cdot». */
export function texPlain(tex) {
  let t = String(tex);
  for (let k = 0; k < 3; k += 1) {
    t = t.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)').replace(/\\sqrt\{([^{}]*)\}/g, '√($1)').replace(/\\text\{([^{}]*)\}/g, '$1')
      .replace(/\^\{([^{}]*)\}/g, '^$1').replace(/_\{([^{}]*)\}/g, '$1');
  }
  return t.replace(/\{,\}/g, ',').replace(/\\cdot/g, '·').replace(/\\times/g, '×').replace(/\\leq?/g, '≤').replace(/\\geq?/g, '≥').replace(/\\approx/g, '≈')
    .replace(/\\pi/g, 'π').replace(/\\Delta\s?/g, 'Δ').replace(/\\%/g, '%').replace(/\\[,;! ]/g, ' ').replace(/\\left|\\right/g, '')
    .replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '').replace(/\(([^()+\-·/ ]+)\)\/\(([^()+\-·/ ]+)\)/g, '$1/$2').replace(/\s+/g, ' ').trim();
}
// единица у поля расчёта — по набранному числу: «3 станка», «5 станков» (жалоба mv4j067n);
// пока поле пустое — «станков»
export function unitFor(inst, val) {
  if (!inst.units) return inst.unit;
  const x = Number(String(val || '').replace(',', '.').replace('−', '-'));
  if (!val || !Number.isFinite(x)) return inst.unit;
  return Number.isInteger(x) ? plural(x, ...inst.units) : inst.units[1];
}
export function examAnswer(inst) {
  if (inst.form === 'match') {
    const digits = inst.items.map((it) => inst.bins.indexOf(it.bin) + 1).join('');
    return `${digits} (${inst.items.map((it, k) => `${EXAM_LETTERS[k]}${inst.bins.indexOf(it.bin) + 1}`).join(' ')})`;
  }
  return inst.options.map((o, k) => (o.correct ? k + 1 : null)).filter(Boolean).join('');
}
/* ОТВЕТ УЧЕНИКА СЛОВАМИ — для «Спросить Инфлю» (api/_lib/ask-prompt.js). Раньше помощнику уходил JSON ответа, и в домино
   он не видел, где ученик ошибся (жалоба 29.11, mx1f6tas: «пишу, почему у меня ошибка, — она пишет, что ошибки нет»).
   Здесь — что ученик выбрал или собрал, где ошибся и что засчитано; верный ответ помощник берёт отдельно (answerText). */
export function describeAnswer(inst, resp) {
  const plain = (nodes) => (nodes || []).map((n) => (n.t === 'text' ? n.v : n.t === 'math' ? texPlain(n.v) : n.c ? plain(n.c) : '')).join('');
  const txt = (list, key) => { const it = (list || []).find((x) => x.key === key); return it ? plain(it.text) : String(key); };
  if (resp == null || resp === '') return '';
  try {
    switch (inst.kind) {
      case 'choice': case 'gap': return txt(inst.options, resp);
      case 'tf': return resp === true ? 'Верно' : resp === false ? 'Неверно' : String(resp);
      case 'calc': return String(resp);
      case 'match': return inst.left.map((l) => `${plain(l.text)} — ${resp[l.key] ? txt(inst.right, resp[l.key]) : '(не соединено)'}`).join('; ');
      case 'sort': return inst.bins.map((b) => `${b}: ${inst.items.filter((it) => resp[it.key] === b).map((it) => plain(it.text)).join(', ') || '—'}`).join('; ');
      case 'report': return `ошибки: ${inst.rows.filter((r) => resp[r.key]).map((r) => r.raw).join(', ') || '—'}`;
      case 'exam': {
        if (resp.form === 'match' || inst.form === 'match') return inst.items.map((it) => `${plain(it.text)} → ${(resp.map || resp)[it.key] || '—'}`).join('; ');
        const keys = Array.isArray(resp) ? resp : resp.keys || (resp.key ? [resp.key] : []);
        return keys.map((k) => `«${txt(inst.options, k)}»`).join(', ') || '(ничего не выбрано)';
      }
      case 'shift': return shiftLabel(inst.chart, resp);
      case 'news': return inst.vars.map((v) => `${v.label} ${({ '+': '↑', '-': '↓', 0: '—' })[resp[v.key]] || '?'}`).join(', ');
      case 'tiles': return Array.isArray(resp) ? resp.map((k) => txt(inst.tiles, k)).join(' ') : '';
      case 'curve': return Array.isArray(resp) ? shiftLabel('supply-demand', resp) : String(resp);
      case 'price': return `цена ${resp}`;
      case 'point': return resp && resp.q != null ? `объём ${resp.q}, цена ${resp.p}` : '';
      case 'domino': {
        const falls = (resp.falls || []).map((f) => `на ${f.at + 1}-м звене поставил «${txt(inst.deck, f.key)}» — домино упало: это не следует из предыдущего`);
        const chain = (resp.placed || []).map((k) => `«${txt(inst.deck, k)}»`).join(' → ');
        return `${falls.length ? `Ошибки: ${falls.join('; ')}. ` : 'Собрал без ошибок. '}${chain ? `Итоговая цепочка: ${chain}.` : ''}`;
      }
      case 'data': return inst.ask === 'choice' ? txt(inst.options, resp) : inst.ask === 'number' ? String(resp) : itemText(inst.data, resp, inst.vunit);
      case 'open': return resp && resp.skip ? '(пропустил)' : String(resp.text || resp);
      default: return typeof resp === 'object' ? JSON.stringify(resp).slice(0, 300) : String(resp);
    }
  } catch { return typeof resp === 'object' ? JSON.stringify(resp).slice(0, 300) : String(resp); }
}

export function answerText(inst) {
  const plain = (nodes) => (nodes || []).map((n) => (n.t === 'text' ? n.v : n.t === 'math' ? texPlain(n.v) : n.c ? plain(n.c) : '')).join('');
  switch (inst.kind) {
    case 'choice': case 'gap': return plain(inst.options.find((o) => o.correct).text);
    case 'tf': return inst.answer ? 'Верно' : 'Неверно';
    case 'match': return inst.left.map((l) => `${plain(l.text)} — ${plain(inst.right.find((r) => r.key === l.key).text)}`).join('; ');
    case 'sort': return inst.bins.map((b) => `${b}: ${inst.items.filter((it) => it.bin === b).map((it) => plain(it.text)).join(', ')}`).join('; ');
    case 'report': return inst.rows.filter((r) => r.fix).map((r) => `${r.raw}: не ${r.value}, а ${r.fix}`).join('; ');
    // как в бланке: цифры подряд; у соответствия — ещё и «А1 Б2 …»
    case 'exam': return examAnswer(inst);
    // единица по числу: «2 чашки», «5 чашек», «2,5 чашки»
    case 'calc': return inst.units ? `${fmt(inst.answer)} ${Number.isInteger(inst.answer) ? plural(inst.answer, ...inst.units) : inst.units[1]}` : withUnit(inst.answer, inst.unit);
    case 'shift': return shiftLabel(inst.chart, inst.answer);
    case 'news': return inst.vars.map((v) => `${v.label} ${({ '+': '↑', '-': '↓', 0: '—' })[inst.expect[v.key]]}`).join(', ');
    case 'tiles': return inst.solution.map((k) => inst.tiles.find((t) => t.key === k).text).join(' ');
    case 'curve': return shiftLabel('supply-demand', inst.answer);
    case 'price': return `цена ${fmt(inst.answer)}`;
    case 'point': return `объём ${fmt(inst.answer.q)}, цена ${fmt(inst.answer.p)}`;
    case 'swipe': case 'rush': return `верных минус ошибок — не меньше ${GAME_PASS}`;
    case 'wallet': return gameRule('wallet');
    case 'open': return 'свой ответ — пара продуманных предложений';
    case 'domino': return inst.chain.map((k) => plain(inst.deck.find((c) => c.key === k).text)).join(' → ');
    case 'data': return inst.ask === 'choice' ? answerText({ ...inst, kind: 'choice' }) : inst.ask === 'number' ? answerText({ ...inst, kind: 'calc' }) : itemText(inst.data, inst.answer, inst.vunit);
    default: return '';
  }
}

/* ------------------------------ СБОРКА УРОКА ------------------------------
   Свои упражнения урока плюс повторение прошлых уроков юнита — около трети урока, всего
   10–15. Повторение вперемешку со своими, первым идёт своё упражнение. */
// картинки шагов «Знакомства» (pic=…): значки, которые рисует src/learn.jsx
export const STEP_PICS = ['clock', 'scale', 'hourglass', 'ticket', 'trending-up', 'circle-check', 'medal', 'arrow-left-right', 'handshake',
  'coffee', 'wallet', 'link', 'utensils', 'boxes', 'users', 'snowflake', 'arrow-down-to-line', 'arrow-up-to-line', 'croissant', 'landmark', 'radio', 'flag', 'factory', 'bike'];
// шаг читается секунд за пятнадцать, карточка слова — за восемь, пункт итогов — за десять
export const STEP_SECONDS = 15;
// «Откройте сами»: пять-шесть дней в кофейне — около сорока пяти секунд
export const DISCOVER_SECONDS = 45;
const stepsSeconds = (inner) => inner.reduce((s, c) => s + (c.discover ? DISCOVER_SECONDS : STEP_SECONDS), 0);
export const FLASH_SECONDS = 8;
export const POINT_SECONDS = 10;
// в практике — не больше десяти своих упражнений за раз: при повторе урока набор другой
export const PRACTICE_OWN = 10;
export const REVIEW_SIZE = 12;
// из прошлых юнитов Пути — до трёх заданий «Повторения» (docs/mechanics.md, «Задания урока»)
export const PAST_IN_REVIEW = 3;
// упражнения, годные для повторения и проверок: в одно действие, без игрового счёта
const reviewable = (e) => !GAME_KINDS.includes(e.kind) && e.kind !== 'open';
// и без алмазных: их видели только те, кто проходил урок на алмазном уровне
// задание экзамена — только в своей практике и в «Повторить ошибки»: в повторении и итогах оно растянуло бы урок за 5 минут
const basic = (e) => reviewable(e) && !e.diamond && e.kind !== 'exam';
const stepCards = (lesson, items, inner = lesson.inner) => {
  const cards = {};
  inner.forEach((c) => { if (items[c.at]) (cards[items[c.at].uid] = cards[items[c.at].uid] || []).push(c.idea); });
  return cards;
};
const sum = (items) => items.reduce((a, it) => a + (it.seconds || SECONDS[it.kind]), 0);
// карточки слов урока «Слова»: слово — на лицевой стороне, короткое определение — на обороте
export const flashCards = (lesson) => lesson.terms.map((t) => ({ id: `${lesson.id}:card:${t.term}`, flash: true, term: t.term, title: termName(t.term), text: text(t.text), ...(t.example ? { example: text(t.example) } : {}) }));
/* Меньше повторов: seen — сколько раз ученик уже встречал упражнение (learn.seen). В
   повторение, проверку и тест юнита первыми идут те, что он видел реже; задача, которая
   вернётся с новыми числами, повтором не считается. */
const canRenumber = (e) => !!(e.variant || e.vary || (e.source && TEMPLATE_BY_SOURCE[e.source]));
const timesSeen = (e, seen) => (canRenumber(e) ? 0 : (seen[e.id] || 0));
const bySeen = (list, seen, rand) => shuffle(list, rand).map((e, k) => [e, timesSeen(e, seen), k]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
/* n заданий из списка (он уже в порядке bySeen): реже виденные — первыми, как и раньше; среди одинаково виденных —
   вид, которого в уроке ещё нет или меньше всего. «Выбор ответа», «Верно или неверно» и «Заполните пропуск» — один
   вид «в одно касание»: урок не набирает их подряд (пункт владельца 25.11: «практика скучная — только вопросы, где
   нужно выбрать вариант ответа»). have — виды, которые уже в уроке (закреплённые «Домино» и экзамен, свои задания) */
const TAP_KINDS = ['choice', 'gap', 'tf'];
const kindFamily = (k) => (TAP_KINDS.includes(k) ? 'tap' : k);
export function pickDiverse(list, n, seen = {}, have = []) {
  const left = list.map((e, k) => ({ e, k, t: timesSeen(e, seen) }));
  const count = {}; have.forEach((k) => { const f = kindFamily(k); count[f] = (count[f] || 0) + 1; });
  const out = [];
  while (out.length < n && left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i += 1) {
      const a = left[i]; const b = left[best];
      const ka = count[kindFamily(a.e.kind)] || 0; const kb = count[kindFamily(b.e.kind)] || 0;
      if (a.t < b.t || (a.t === b.t && (ka < kb || (ka === kb && a.k < b.k)))) best = i;
    }
    const [x] = left.splice(best, 1); out.push(x.e);
    const f = kindFamily(x.e.kind); count[f] = (count[f] || 0) + 1;
  }
  return out;
}

/* Персональная программа (src/learn/program.js) подстраивает урок:
   level — «easy» (точность ниже 60%): в выборе ответа три варианта вместо четырёх, а разбор
   ошибки — по шагам (steps); «hard» (выше 90%): в практике часть упражнений заменяют задачи
   семинарского и олимпиадного уровня (hard: 2 или 3);
   weak — уроки со слабой точностью: их упражнения первыми идут в «Повторение»;
   seen — сколько раз ученик видел каждое упражнение: реже виденное — первым;
   diamond — алмазный уровень: повтор пройденного урока с усложнением (см. ниже). */
export function buildLesson(lessonId, rand = Math.random, opts = {}) {
  if (opts.diamond) return buildDiamond(lessonId, rand, opts);
  const p = buildLessonBase(lessonId, rand, opts);
  const level = opts.level || 'normal';
  if (level === 'easy') p.items = p.items.map((it) => easier(it, rand));
  return p;
}
/* ------------------------------ ПОВТОР БЕЗ ЗУБРЁЖКИ ------------------------------
   Задача, которая возвращается (после ошибки в уроке, в «Повторении», в практике), не
   должна быть той же самой — иначе запоминается ответ, а не решение. По порядку:
   1) у задачи есть генератор вариантов — те же условия с новыми числами;
   2) у автоупражнения из задачи главы есть параллельный вариант — расчёт с новыми числами;
   3) похожий вопрос на ту же тему: из того же шага урока, иначе того же вида или любой ещё не
      заданный из урока, иначе из урока раньше этого в том же разделе главы (того же вида, если есть) —
      из уроков дальше по Пути никогда: там может быть тема, которой ещё не учили;
   4) если ничего нет — та же задача с перемешанными вариантами.
   fresh — что вышло ('numbers' | 'sibling' | 'same'), of — id исходной задачи. */
// первый тип вариантов на задачу (базовый раньше семинарского): автоупражнение из задачи возвращается им
const TEMPLATE_BY_SOURCE = {};
TEMPLATES.filter((t) => t.gen(seeded(1)).parts.length === 1).forEach((t) => { if (!TEMPLATE_BY_SOURCE[t.source]) TEMPLATE_BY_SOURCE[t.source] = t.id; });
function siblingOf(ex, avoid, rand) {
  const lesson = LESSON_BY_ID[ex.lesson];
  if (!lesson) return null;
  const list = lesson.exercises;
  const idx = list.findIndex((e) => e.id === ex.id);
  const free = (e) => e.id !== ex.id && !avoid.has(e.id) && reviewable(e) && (!e.diamond || !!ex.diamond);
  let pool = [];
  if (lesson.inner.length && idx >= 0) {
    const starts = lesson.inner.map((c) => c.at);
    const from = Math.max(...starts.filter((a) => a <= idx), 0);
    const to = starts.filter((a) => a > idx).sort((a, b) => a - b)[0] ?? list.length;
    pool = list.slice(from, to).filter(free);
  }
  if (!pool.length) pool = list.filter((e) => free(e) && e.kind === ex.kind);
  if (!pool.length) pool = list.filter(free);
  // в уроке всё уже спрошено — вопрос того же вида из другого урока того же раздела главы
  if (!pool.length) {
    // только из уроков раньше этого: позже может быть тема, которой ещё не учили
    const near = UNIT_BY_ID[lesson.unitId].lessons.filter((l) => l.no < lesson.no && l.section === lesson.section).flatMap((l) => l.exercises).filter(free);
    pool = near.filter((e) => e.kind === ex.kind);
    if (!pool.length) pool = near;
  }
  if (!pool.length) return null;
  return EXERCISES[pool[Math.floor(rand() * pool.length)].id];
}
export function freshCopy(ex, rand = Math.random, extra = {}, { avoid = new Set(), sibling = true } = {}) {
  if (ex.variant) return instantiate(ex, rand, { ...extra, fresh: 'numbers', of: ex.id });
  if (ex.vary) return instantiate(ex, rand, { ...extra, fresh: 'numbers', of: ex.id, renumber: true });
  const tpl = ex.source && TEMPLATE_BY_SOURCE[ex.source];
  if (tpl) return instantiate({ id: `var:${tpl}`, kind: 'calc', variant: tpl, lesson: ex.lesson, unitId: ex.unitId }, rand, { ...extra, fresh: 'numbers', of: ex.id });
  const sib = sibling ? siblingOf(ex, avoid, rand) : null;
  if (sib) return instantiate(sib, rand, { ...extra, fresh: 'sibling', of: ex.id });
  return instantiate(ex, rand, { ...extra, fresh: 'same' });
}
// повтор после ошибки в уроке: avoid — задачи, которые уже есть в этом уроке
/* Замены нет (fresh: 'same') — повтора в уроке нет: ответ только что показан, та же задача проверила бы
   память, а не понимание (жалоба mvthz3xx: «два раза ошибся — два одинаковых вопроса»). Ждёт в «Повторить ошибки». */
export const retryWorth = (copy) => !!copy && copy.fresh !== 'same';
export function retryOf(inst, rand = Math.random, avoid = []) {
  const base = EXERCISES[inst.of || inst.id] || (inst.variant ? { id: inst.id, kind: 'calc', variant: inst.variant, lesson: inst.lesson, unitId: inst.unitId } : null);
  if (!base) return { ...inst, fresh: 'same' };
  const keep = Object.fromEntries(['review', 'past', 'practice', 'check', 'hard', 'weak', 'steps', 'noRetry'].filter((k) => inst[k]).map((k) => [k, inst[k]]));
  // повтор идёт в конце урока, когда нужного сюжета эфира уже нет на экране
  const copy = freshCopy(base, rand, { ...keep, outside: true }, { avoid: new Set(avoid), sibling: true });
  return inst.steps ? easier(copy, rand) : copy;
}

// три варианта вместо четырёх: верный и две ошибки — те, у которых есть объяснение, первыми
function easier(it, rand) {
  const out = { ...it, steps: true };
  if ((it.kind === 'choice' || it.kind === 'gap') && it.options.length > 3) {
    const right = it.options.find((o) => o.correct);
    const wrong = it.options.filter((o) => !o.correct).sort((a, b) => (b.why ? 1 : 0) - (a.why ? 1 : 0)).slice(0, 2);
    out.options = shuffle([right, ...wrong], rand);
  }
  return out;
}
/* Задачи семинарского и олимпиадного уровня — для алмазного уровня и сильных учеников. Урок не
   спрашивает того, чему ещё не учил: задачи берутся только из списков hard="…" этого урока и
   уроков до него (каждый список — задачи на тему своего урока). «Повторение» и «Итоги» — в конце
   юнита, им годятся все задачи юнита. upto — номер урока. */
const hardEntry = (unitId, id) => {
  if (id.startsWith('var:')) {
    const t = TEMPLATE_BY_ID[id.slice(4)];
    if (!t || t.chapter !== unitId || t.gen(seeded(1)).parts.length !== 1) throw new Error(`hard: нет варианта ${id} с одним ответом в ${unitId}`);
    return { id, kind: 'calc', variant: t.id, lesson: null, unitId, level: Math.max(2, t.level) };
  }
  const p = PROBLEMS[id];
  if (!p || p.chapter !== unitId) throw new Error(`hard: нет задачи ${id} в ${unitId}`);
  return { ...fromProblem(id), lesson: null, unitId, level: p.block.level };
};
function hardPool(unitId, upto = Infinity) {
  const unit = UNIT_BY_ID[unitId];
  const probs = Object.keys(PROBLEMS).filter((id) => PROBLEMS[id].chapter === unitId && PROBLEMS[id].block.level >= 2);
  const multi = probs.filter((id) => PROBLEMS[id].block.kind === 'number' && PROBLEMS[id].block.parts.length > 1);
  if (upto === Infinity) {
    const autos = [];
    probs.forEach((pid) => { try { autos.push({ ...fromProblem(pid), lesson: null, unitId, level: PROBLEMS[pid].block.level }); } catch { /* многошаговая — в упражнение не годится */ } });
    const variants = templatesOf(unitId).filter((t) => t.level === 2 && t.gen(seeded(1)).parts.length === 1).map((t) => ({ id: `var:${t.id}`, kind: 'calc', variant: t.id, lesson: null, unitId, level: 2 }));
    return { variants, autos: noTwins(autos, variants), multi };
  }
  const ids = [...new Set(unit.lessons.filter((l) => l.no <= upto).flatMap((l) => l.hard))];
  const list = ids.map((id) => hardEntry(unitId, id));
  const variants = list.filter((e) => e.variant);
  return { variants, autos: noTwins(list.filter((e) => !e.variant), variants), multi };
}
// задача учебника с шаблоном приходит с новыми числами — это и есть шаблон: дважды в урок не берём
const noTwins = (autos, variants) => autos.filter((e) => !(e.source && variants.some((v) => v.variant === TEMPLATE_BY_SOURCE[e.source])));
export const HARD_IN_PRACTICE = 2;
/* Задача посложнее не приходит снова и снова (жалоба mvrd8goi: «в сотый раз вижу» — у раннего урока
   список hard короткий, и одни и те же две задачи стояли в каждом уроке сильного ученика): реже
   виденные — первыми, а задачу с неизменными числами, виденную HARD_SEEN_MAX раз, больше не берём. */
export const HARD_SEEN_MAX = 3;
const freshHard = (list, seen, rand) => bySeen(list.filter((e) => timesSeen(e, seen) < HARD_SEEN_MAX), seen, rand);
// задача семинарского уровня: у задачи учебника с шаблоном и у расчёта с параметрами — сразу новые
// числа (жалоба mv4j2khb: в алмазном «Повторении» она приходила с числами из учебника), иначе — как есть
function hardInstance(e, rand) {
  const extra = { hard: e.level >= 3 ? 3 : 2 };
  return !e.variant && canRenumber(e) ? freshCopy(e, rand, extra, { sibling: false }) : instantiate(e, rand, extra);
}
const ownOf = (lesson) => lesson.exercises.filter((e) => !e.diamond).map((e) => EXERCISES[e.id]);
/* Задания прошлых юнитов для «Повторения» (docs/mechanics.md): юниты, что стоят на Пути раньше этого. Порядок —
   ошибки оттуда, решённое (реже виденное — первым), потом невиденное; берём по одному с юнита, пока хватает. */
export function pastForReview(unit, rand = Math.random, { mistakes = [], seen = {} } = {}, limit = PAST_IN_REVIEW) {
  const k = UNITS.findIndex((u) => u.id === unit.id);
  const pool = UNITS.slice(0, Math.max(0, k)).filter((u) => u.lessons.length)
    .flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((e) => EXERCISES[e.id]))).filter(basic);
  if (!pool.length) return [];
  const wrong = shuffle(pool.filter((e) => mistakes.includes(e.id)), rand);
  const rest = pool.filter((e) => !mistakes.includes(e.id));
  const met = shuffle(rest.filter((e) => (seen[e.id] || 0) > 0), rand).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  const fresh = shuffle(rest.filter((e) => !((seen[e.id] || 0) > 0)), rand);
  const order = [...wrong, ...met, ...fresh];
  const out = []; const units = new Set();
  for (const e of order) { if (out.length >= limit) break; if (!units.has(e.unitId)) { out.push(e); units.add(e.unitId); } }
  for (const e of order) { if (out.length >= limit) break; if (!out.includes(e)) out.push(e); }
  return out;
}
function buildLessonBase(lessonId, rand, { mistakes = [], hinted = [], level = 'normal', weak = [], seen = {}, replay = false }) {
  const lesson = LESSON_BY_ID[lessonId];
  const unit = UNIT_BY_ID[lesson.unitId];
  if (['intro', 'story', 'listen'].includes(lesson.kind)) {
    // шаги и вопросы строго по порядку, без повторения: это первая встреча с темой; повтор урока —
    // расчёты с новыми числами
    const items = ownOf(lesson).map((e) => instantiate(e, rand, replay ? { renumber: true } : {}));
    const inner = lesson.inner.filter((c) => !c.diamond);
    return { lesson, items, cards: stepCards(lesson, items, inner), seconds: sum(items) + stepsSeconds(inner) };
  }
  if (lesson.kind === 'words') {
    const items = lesson.exercises.map((e) => instantiate(EXERCISES[e.id], rand));
    const flash = flashCards(lesson);
    return { lesson, items, cards: { [items[0].uid]: flash }, seconds: sum(items) + flash.length * FLASH_SECONDS };
  }
  if (lesson.kind === 'game') {
    // раунды — по порядку: от простого к быстрому
    const items = lesson.exercises.map((e) => instantiate(EXERCISES[e.id], rand, { noRetry: true }));
    return { lesson, items, cards: {}, seconds: sum(items) };
  }
  if (lesson.kind === 'review') {
    // до трёх — из прошлых юнитов Пути: ошибки оттуда, потом решённое, потом остальное; по одному с юнита
    // кандидатов с запасом: задача прошлого юнита может совпасть со своей (тот же генератор чисел) — такую пропускаем
    const pastPool = pastForReview(unit, rand, { mistakes, seen }, PAST_IN_REVIEW * 4);
    const pastN = Math.min(PAST_IN_REVIEW, pastPool.length);
    // ошибки этого юнита — первыми, за ними решённые с подсказкой, дальше — остальное вперемешку
    const pool = unit.lessons.filter((l) => l.no < lesson.no).flatMap((l) => l.exercises.map((e) => EXERCISES[e.id])).filter(basic);
    const wrong = pool.filter((e) => mistakes.includes(e.id));
    const helped = pool.filter((e) => hinted.includes(e.id) && !mistakes.includes(e.id));
    // остальное: сначала из уроков со слабой точностью, потом прочее; внутри — реже виденное первым
    const other = pool.filter((e) => !mistakes.includes(e.id) && !hinted.includes(e.id));
    const rest = [...bySeen(other.filter((e) => weak.includes(e.lesson)), seen, rand), ...bySeen(other.filter((e) => !weak.includes(e.lesson)), seen, rand)];
    const order = [...shuffle(wrong, rand), ...shuffle(helped, rand), ...rest];
    // двенадцать упражнений вместе с прошлыми юнитами; если они все быстрые — ещё несколько, чтобы вышло минуты три
    // ошибки и решённое с подсказкой — похожей задачей или новыми числами, прочее — с новыми числами, где они есть;
    // одна и та же задача (тот же генератор чисел) дважды не приходит
    const avoid = new Set([...order.slice(0, 15), ...pastPool].map((e) => e.id));
    const items = []; const used = new Set();
    // похожая задача — не из уже взятых: иначе ошибка или подсказанное задание молча выпадали из повторения
    const add = (e, extra, sibling) => {
      const av = new Set([...avoid, ...used]);
      let it = freshCopy(e, rand, extra, { avoid: av, sibling });
      if (used.has(it.id) && sibling) it = freshCopy(e, rand, extra, { avoid: av, sibling: false });
      if (used.has(it.id)) return false; items.push(it); used.add(it.id); return true;
    };
    let k = 0;
    for (; k < order.length && items.length < REVIEW_SIZE - pastN; k += 1) add(order[k], { review: true }, mistakes.includes(order[k].id) || hinted.includes(order[k].id));
    let got = 0;
    for (const e of pastPool) { if (got >= pastN) break; if (add(e, { review: true, past: e.unitId }, mistakes.includes(e.id))) got += 1; }
    // все быстрые — ещё несколько своих, чтобы вышло минуты три (не больше пятнадцати)
    for (; k < order.length && items.length < 15 && sum(items) < 180; k += 1) add(order[k], { review: true }, false);
    return { lesson, items: shuffle(items, rand), cards: {}, seconds: sum(items) };
  }
  if (lesson.kind === 'summary') {
    // пункты итогов подряд, потом тест по юниту — как проверка юнита, десять упражнений
    const items = unitTest(unit, lesson.no, rand, seen);
    const points = lesson.inner.filter((c) => !c.diamond).map((c) => c.idea);
    return { lesson, items, cards: { [items[0].uid]: points }, seconds: sum(items) + points.length * POINT_SECONDS };
  }
  const all = ownOf(lesson);
  // свои — не больше десяти, в прежнем порядке (случайный набор при каждом прохождении; реже виденные — первыми);
  // «Домино» урока — всегда: в нём ученик сам строит цепочку, а не только отвечает; задание экзамена — тоже всегда
  const pinned = all.map((e, k) => (SELF_CHECK.includes(e.kind) || e.kind === 'exam' ? k : -1)).filter((k) => k >= 0);
  // свои — разных видов (pickDiverse): не десять «выборов ответа» подряд, а расчёт, таблица, сортировка, график…
  const keep = new Set([...pinned, ...pickDiverse(bySeen(all.map((e, k) => ({ ...e, k })).filter((e) => !pinned.includes(e.k)), seen, rand), PRACTICE_OWN - pinned.length, seen, pinned.map((k) => all[k].kind)).map((e) => e.k)]);
  const own = all.filter((_, k) => keep.has(k));
  // начинать с упражнения в одно касание, а не с расчёта или сборки
  const easy = own.findIndex((e) => SECONDS[e.kind] <= 12);
  if (easy > 0) own.unshift(own.splice(easy, 1)[0]);
  const prev = unit.lessons.filter((l) => l.no < lesson.no).flatMap((l) => l.exercises.map((e) => EXERCISES[e.id])).filter(basic);
  const nReview = Math.min(prev.length, Math.max(0, Math.min(15 - own.length, Math.round(own.length / 2))));
  // повторение — из реже виденного: одна и та же задача не всплывает в каждом уроке юнита
  // и повторение — видов, которых в уроке меньше
  const review = pickDiverse(bySeen(prev, seen, rand), nReview, seen, own.map((e) => e.kind));
  const items = own.map((e) => instantiate(e, rand));
  review.forEach((e) => {
    const at = 1 + Math.floor(rand() * items.length);
    items.splice(at, 0, freshCopy(e, rand, { review: true }, { sibling: false }));
  });
  // урок — не дольше пяти минут: лишнее снимаем с конца, свои и повторение поровну
  while (estimate(items) > LESSON_MAX_SECONDS && items.length > 10) {
    const rev = items.filter((it) => it.review).length;
    const dropReview = rev / (items.length - 1) > 0.34;
    // снимаем задание самого частого вида (обычно «в одно касание»), при равенстве — последнее: урок короче, а видов
    // в нём не меньше (раньше снималось просто последнее — и уходил единственный расчёт или таблица)
    const fam = {}; items.forEach((it) => { const f = kindFamily(it.kind); fam[f] = (fam[f] || 0) + 1; });
    const can = items.map((it, i) => i).filter((i) => i > 0 && !!items[i].review === dropReview && !SELF_CHECK.includes(items[i].kind) && items[i].kind !== 'exam');
    if (!can.length) break;
    const k = can.reduce((a, b) => (fam[kindFamily(items[b].kind)] >= fam[kindFamily(items[a].kind)] ? b : a));
    items.splice(k, 1);
  }
  /* десять заданий — нижняя граница урока, а он всё ещё дольше пяти минут (два «Домино», экзамен и долгие расчёты
     или «Домино» прошлого урока в повторении): самое долгое задание, кроме своих «Домино» и экзамена, меняем на
     быстрое из того же источника — своё на своё, повторение на повторение. Без этого урок выходил на 311–313 с */
  for (let guard = 0; estimate(items) > LESSON_MAX_SECONDS && guard < items.length; guard += 1) {
    const pinnedOwn = (it) => !it.review && (SELF_CHECK.includes(it.kind) || it.kind === 'exam');
    const slow = items.map((it, i) => ({ it, i })).filter(({ it, i }) => i > 0 && !pinnedOwn(it) && (it.seconds || SECONDS[it.kind]) > 12);
    if (!slow.length) break;
    const { it, i } = slow.reduce((a, b) => ((b.it.seconds || SECONDS[b.it.kind]) > (a.it.seconds || SECONDS[a.it.kind]) ? b : a));
    const used = new Set(items.map((x) => x.of || x.id));
    const repl = (it.review ? prev : all).find((e) => SECONDS[e.kind] <= 12 && !used.has(e.id));
    if (!repl) break;
    items[i] = it.review ? freshCopy(repl, rand, { review: true }, { sibling: false }) : instantiate(repl, rand);
  }
  // сильному ученику — задачи семинарского и олимпиадного уровня вместо последних своих
  if (level === 'hard') {
    const { variants, autos } = hardPool(unit.id, lesson.no);
    // задача учебника, которая уже есть в уроке обычным шагом, второй раз «семинаром» не приходит (жалоба mvde42co)
    const taken = new Set(items.map((it) => it.id));
    const hard = freshHard([...variants, ...autos].filter((e) => !taken.has(e.id)), seen, rand).slice(0, HARD_IN_PRACTICE);
    hard.forEach((e) => {
      const k = items.map((it, i) => i).reverse().find((i) => i > 0 && !items[i].review && !items[i].hard && !SELF_CHECK.includes(items[i].kind));
      const it = hardInstance(e, rand);
      if (k != null && items.length >= 10) items.splice(k, 1, it); else items.push(it);
    });
  }
  return { lesson, items, cards: {}, seconds: estimate(items) };
}
export const LESSON_MAX_SECONDS = 300;
export const estimate = (items) => IDEA_SECONDS + items.reduce((s, it) => s + (it.seconds || SECONDS[it.kind]), 0);

/* «Проверка юнита»: расчёты по параллельным вариантам с новыми числами и упражнения всех
   уроков юнита вперемешку (реже виденные — первыми), 10 штук. Сдана, если ошибок с первой
   попытки не больше одной. */
function unitTest(unit, beforeNo, rand, seen = {}) {
  const variants = templatesOf(unit.id).filter((t) => t.level === 1 && t.gen(seeded(1)).parts.length === 1).map((t) => ({ id: `var:${t.id}`, kind: 'calc', variant: t.id, lesson: null, unitId: unit.id }));
  const pool = bySeen(unit.lessons.filter((l) => l.no < beforeNo).flatMap((l) => l.exercises.map((e) => EXERCISES[e.id])).filter((e) => !e.variant && basic(e)), seen, rand);
  return shuffle([...variants, ...pool].slice(0, 10).map((e) => instantiate(e, rand, { check: true })), rand);
}
export function buildUnitCheck(unitId, rand = Math.random, { seen = {} } = {}) {
  const unit = UNIT_BY_ID[unitId];
  return { course: unit, items: unitTest(unit, Infinity, rand, seen), passMistakes: 1 };
}
/* Тест уровня — по материалу уровня: задачи всех его юнитов с уроками вперемешку, поровну от
   каждого (около 12), зачёт — не больше одной ошибки на шесть задач. Сдан — все юниты уровня
   сданы (passUnit), и открывается следующий уровень. */
export const LEVEL_TEST_SIZE = 12;
export function buildLevelCheck(levelId, rand = Math.random, { seen = {} } = {}) {
  const units = levelUnits(levelId);
  const per = Math.max(2, Math.ceil(LEVEL_TEST_SIZE / Math.max(1, units.length)));
  const items = shuffle(units.flatMap((u) => unitTest(u, Infinity, rand, seen).slice(0, per)), rand).slice(0, Math.max(LEVEL_TEST_SIZE, units.length * 2));
  return { level: LEVEL_BY_ID[levelId], units: units.map((u) => u.id), items, passMistakes: Math.max(1, Math.floor(items.length / 6)) };
}

/* «Большое повторение» в конце уровня (docs/mechanics.md, «Большое повторение: в конце каждого уровня»): 15 заданий,
   две трети — из юнитов этого уровня поровну, треть — из прошлых уровней (на первом — только он сам). В каждом юните
   сначала — его ошибки (похожей задачей или с новыми числами), потом реже виденное; расчёты — с новыми числами. */
export const levelBefore = (levelId) => LEVELS.slice(0, Math.max(0, LEVELS.findIndex((l) => l.id === levelId))).map((l) => l.id);
export function buildLevelReview(levelId, learn = {}, rand = Math.random) {
  const seen = learn.seen || {};
  const mistakes = new Set((learn.mistakes || []).map((m) => m.id));
  const units = levelUnits(levelId);
  const past = levelBefore(levelId).flatMap((id) => levelUnits(id));
  const nPast = past.length ? Math.round(LEVEL_REVIEW_SIZE / 3) : 0;
  const nOwn = LEVEL_REVIEW_SIZE - nPast;
  const used = new Set();
  // n заданий из юнитов поровну: по кругу, из каждого — следующее из его очереди (ошибки — первыми)
  const take = (list, n) => {
    const queues = list.map((u) => {
      const wrong = u.lessons.flatMap((l) => l.exercises.map((e) => EXERCISES[e.id])).filter((e) => mistakes.has(e.id) && basic(e))
        .map((e) => freshCopy(e, rand, { check: true, review: true }, { sibling: true }));
      return [...shuffle(wrong, rand), ...unitTest(u, Infinity, rand, seen)];
    });
    const out = [];
    for (let round = 0; out.length < n && queues.some((q) => q.length); round += 1) {
      for (const q of shuffle(queues.filter((x) => x.length), rand)) {
        if (out.length >= n) break;
        while (q.length) { const it = q.shift(); const key = it.of || it.id; if (used.has(key)) continue; used.add(key); out.push(it); break; }
      }
    }
    return out;
  };
  const own = take(units, nOwn);
  const old = take(past, nPast + Math.max(0, nOwn - own.length));
  const items = shuffle([...own, ...old], rand).slice(0, LEVEL_REVIEW_SIZE).map((it) => ({ ...it, levelReview: levelId }));
  return { level: LEVEL_BY_ID[levelId], items, seconds: estimate(items) };
}

/* ------------------------------ АЛМАЗНЫЙ УРОВЕНЬ ------------------------------
   Пройденный урок можно пройти ещё раз — усложнённым. Что меняется по видам:
   «Знакомство», «История», «Слушай» — добавляются алмазные шаги урока (теория глубже: формулы
   и расчёты), а если их нет — две задачи семинарского уровня в конце;
   «Практика» — до четырёх своих упражнений заменяют задачи семинарского и олимпиадного уровня
   юнита, остальные — с новыми числами, где они есть;
   «Слова» — пары на время быстрее (25 секунд вместо 40);
   «Мини-игра» — 45 секунд вместо минуты при той же планке;
   «Повторение» и «Итоги» — три задачи семинарского уровня вместо последних.
   Всё в таком уроке помечено diamond: true. Награды — в src/learn/rewards.js. */
export const DIAMOND_HARD = 4;
export const DIAMOND_PAIRS_SECONDS = 25;
const hardItems = (unitId, n, rand, avoid = new Set(), upto = Infinity, seen = {}) => {
  const { variants, autos } = hardPool(unitId, upto);
  return freshHard([...variants, ...autos].filter((e) => !avoid.has(e.id)), seen, rand).slice(0, n).map((e) => hardInstance(e, rand));
};
function buildDiamond(lessonId, rand, opts) {
  const lesson = LESSON_BY_ID[lessonId];
  const unitId = lesson.unitId;
  const mark = (p) => ({ ...p, diamond: true, items: p.items.map((it) => ({ ...it, diamond: true })) });
  if (['intro', 'story', 'listen'].includes(lesson.kind)) {
    // алмазный повтор — расчёты с параметрами приходят с новыми числами
    const items = lesson.exercises.map((e) => instantiate(EXERCISES[e.id], rand, { renumber: true }));
    const deep = lesson.inner.some((c) => c.diamond);
    if (!deep) hardItems(unitId, 2, rand, new Set(items.map((it) => it.id)), lesson.no, opts.seen).forEach((it) => items.push(it));
    // «Откройте сами» на повторе не нужен: кривую ученик уже нашёл
    const inner = lesson.inner.filter((c) => !c.discover);
    // карточки собираются до того, как mark скопирует упражнения: uid у копий тот же
    return mark({ lesson, items, cards: stepCards(lesson, items, inner), seconds: sum(items) + stepsSeconds(inner) });
  }
  if (lesson.kind === 'words') {
    const p = buildLessonBase(lessonId, rand, opts);
    return mark({ ...p, items: p.items.map((it) => (it.timer ? { ...it, timer: DIAMOND_PAIRS_SECONDS } : it)) });
  }
  if (lesson.kind === 'game') {
    const items = lesson.exercises.map((e) => instantiate(EXERCISES[e.id], rand, { noRetry: true, seconds: DIAMOND_GAME_SECONDS }));
    return mark({ lesson, items, cards: {}, seconds: sum(items) });
  }
  if (lesson.kind === 'review' || lesson.kind === 'summary') {
    const p = buildLessonBase(lessonId, rand, opts);
    const hard = hardItems(unitId, 3, rand, new Set(p.items.map((it) => it.id)), Infinity, opts.seen);
    const keep = Math.max(1, p.items.length - hard.length);
    const items = p.items.slice(0, keep).concat(hard);
    // задачи посложнее бывают и короткими («верно или неверно»): урок не короче трёх минут
    const rest = p.items.slice(keep);
    while (sum(items) < 180 && rest.length) items.splice(items.length - hard.length, 0, rest.shift());
    return mark({ ...p, items, seconds: sum(items) + (p.seconds - sum(p.items)) });
  }
  // практика: свои упражнения с новыми числами, последние — задачи посложнее
  const all = lesson.exercises.map((e) => EXERCISES[e.id]);
  const own = shuffle(all, rand).slice(0, PRACTICE_OWN);
  const easy = own.findIndex((e) => SECONDS[e.kind] <= 12);
  if (easy > 0) own.unshift(own.splice(easy, 1)[0]);
  // задача учебника с новыми числами — это её шаблон: если шаблон уже есть в уроке, второй копии не будет
  const items = own.map((e) => freshCopy(e, rand, {}, { sibling: false })).filter((it, k, list) => list.findIndex((x) => x.id === it.id) === k);
  const hard = hardItems(unitId, DIAMOND_HARD, rand, new Set([...all.map((e) => e.id), ...items.map((it) => it.id)]), lesson.no, opts.seen);
  hard.forEach((it, k) => { const at = items.length - 1 - k; if (at > 0 && items.length >= 8) items.splice(at, 1, it); else items.push(it); });
  // короткий урок добираем до трёх минут повторением прошлых уроков юнита (реже виденное — первым)
  const prev = bySeen(UNIT_BY_ID[unitId].lessons.filter((l) => l.no < lesson.no).flatMap((l) => l.exercises.map((e) => EXERCISES[e.id])).filter(basic)
    .filter((e) => !items.some((it) => it.id === e.id)), opts.seen || {}, rand);
  while (estimate(items) < 180 && prev.length) items.splice(1 + Math.floor(rand() * items.length), 0, freshCopy(prev.shift(), rand, { review: true }, { sibling: false }));
  while (estimate(items) > LESSON_MAX_SECONDS && items.length > 8) {
    const k = items.map((it, i) => i).reverse().find((i) => i > 0 && !items[i].hard);
    if (k == null) break;
    items.splice(k, 1);
  }
  return mark({ lesson, items, cards: {}, seconds: estimate(items) });
}

/* Практика: ошибки прошлых уроков (по id упражнения), не больше двенадцати. Если ошибок
   мало — добираем до восьми упражнениями из слабых тем (weak — уроки, по порядку слабости). */
/* Что из ошибок можно решить в практике: упражнения уроков (кроме мини-игр и открытых
   вопросов) и задачи семинарского уровня из уроков. Ошибки, которых в практике нет, на
   «Повторить ошибки» не считаются — иначе счётчик не пустел бы никогда. */
function practiceEntry(id) {
  const e = EXERCISES[id];
  if (e) return reviewable(e) ? e : null;
  try {
    if (String(id).startsWith('var:')) { const t = TEMPLATE_BY_ID[id.slice(4)]; return t ? hardEntry(t.chapter, id) : null; }
    // трудная задача из главы записывается в ошибки как auto:<задача>; многошаговая в упражнение не годится
    const pid = String(id).replace(/^auto:/, '');
    return PROBLEMS[pid] ? hardEntry(PROBLEMS[pid].chapter, pid) : null;
  } catch { return null; }
}
// что из ошибок можно решить в практике — для указателя курса (course-core.js): id → юнит
export const practiceUnitOf = (id) => (practiceEntry(id) || {}).unitId || null;
/* один термин — один вопрос за повторение (жалоба ученика 23.11, pr-w: «Это же буквально прошлый вопрос»: плитки «Общий
   продукт» шли сразу после «Какой это термин: весь выпуск при данном числе работников?»). Ключ — урок и термин у заданий
   слов (tiles, which); у остальных — своё задание */
export const termKey = (id) => { const m = /^(.+):(tiles|which):(.+)$/.exec(String(id)); return m ? `${m[1]}:${m[3]}` : String(id); };
export function buildPractice(mistakeIds, rand = Math.random, { weak = [], seen = {} } = {}) {
  const seenTerm = new Set();
  const exs = mistakeIds.map(practiceEntry).filter(Boolean).filter((e) => { const k = termKey(e.id); if (seenTerm.has(k)) return false; seenTerm.add(k); return true; });
  // ошибка возвращается похожей задачей или с новыми числами — ответ не запомнить
  const avoidMistakes = new Set(exs.map((e) => e.id));
  const items = shuffle(exs, rand).slice(0, PRACTICE_MAX).map((e) => (e.level >= 2 ? { ...hardInstance(e, rand), practice: true } : freshCopy(e, rand, { practice: true }, { avoid: avoidMistakes, sibling: true })));
  const have = new Set(exs.map((e) => e.id));
  for (const lessonId of weak) {
    if (items.length >= PRACTICE_MIN) break;
    const lesson = LESSON_BY_ID[lessonId];
    if (!lesson) continue;
    const pool = bySeen(lesson.exercises.map((e) => EXERCISES[e.id]).filter((e) => basic(e) && !have.has(e.id) && !seenTerm.has(termKey(e.id))), seen, rand);
    pool.slice(0, PRACTICE_MIN - items.length).forEach((e) => { have.add(e.id); seenTerm.add(termKey(e.id)); items.push(instantiate(e, rand, { practice: true, weak: true })); });
  }
  /* ошибок мало, а слабых уроков нет — добрать заданиями тех же уроков, где ошибки (пункт владельца 24.11, п. 10: «странно,
     что доступен повтор ошибки с одной ошибкой, и в итоге урок — одна карточка»): не меньше PRACTICE_PAD карточек */
  const homes = [...new Set(exs.map((e) => e.lesson).filter(Boolean))];
  for (const lessonId of homes) {
    if (items.length >= PRACTICE_PAD) break;
    const lesson = LESSON_BY_ID[lessonId];
    if (!lesson) continue;
    /* реже виденные — первыми (жалоба mwydp2wf, tr-q2-milk: «я в этом задании не ошибался, а видел его в пятый раз, так
       ещё и в повторе ошибок»): одно и то же задание урока не добирается в каждый повтор */
    const pool = bySeen(lesson.exercises.map((e) => EXERCISES[e.id]).filter((e) => e && basic(e) && reviewable(e) && !have.has(e.id) && !seenTerm.has(termKey(e.id))), seen, rand);
    pool.slice(0, PRACTICE_PAD - items.length).forEach((e) => { have.add(e.id); seenTerm.add(termKey(e.id)); items.push(instantiate(e, rand, { practice: true, pad: true })); });
  }
  return { items };
}

/* ЕГЭ И ОГЭ, ЧАСТЬ 1 (пункт владельца 29.11, п. 8; экран — src/learn-exam.jsx): задания экзамена (`:::ex exam`) из
   пройденных уроков, вперемешку, не больше EXAM_DRILL_MAX. test — только ЕГЭ или только ОГЭ. Ошибки здесь — не ошибки
   урока: тренировка в «Повторить ошибки» их не добавляет */
export const EXAM_DRILL_MAX = 8;
export function examDrillIds(learn, test = null) {
  const done = (id) => (((learn && learn.lessons) || {})[id] || {}).runs > 0;
  return UNITS.flatMap((u) => u.lessons.filter((l) => done(l.id)).flatMap((l) => l.exercises
    .filter((e) => e.kind === 'exam' && (!test || e.test === test)).map((e) => e.id)));
}
export function buildExamDrill(learn, rand = Math.random, { test = null } = {}) {
  const pool = [...new Set(examDrillIds(learn, test))].map((id) => EXERCISES[id]).filter(Boolean);
  return { items: shuffle(pool, rand).slice(0, EXAM_DRILL_MAX).map((e) => instantiate(e, rand, { practice: true })) };
}

/* Вступительный тест: по пять упражнений на юнит, юниты — по порядку Пути. Юнит считается
   известным, если в его пятёрке не больше одной ошибки; первая проваленная пятёрка тест
   заканчивает — дальше Путь откроется обычным порядком. */
export const PLACE_PER_UNIT = 5;
export const PLACE_MISTAKES = 1;
export function buildPlacement(rand = Math.random) {
  const items = [];
  pilotUnits().forEach((u) => {
    unitTest(u, Infinity, rand).slice(0, PLACE_PER_UNIT).forEach((it) => items.push({ ...it, placeUnit: u.id, check: true }));
  });
  return { items };
}
// какие юниты открыл тест: подряд с начала, пока в пятёрке юнита не больше одной ошибки
export function placementOpened(items, first) {
  const opened = [];
  for (const u of pilotUnits()) {
    const block = items.filter((it) => it.placeUnit === u.id);
    if (!block.length || block.some((it) => !(it.uid in first))) break;
    const wrong = block.filter((it) => !first[it.uid]).length;
    if (wrong > PLACE_MISTAKES) break;
    opened.push(u.id);
  }
  return opened;
}
// пятёрка юнита уже провалена — дальше спрашивать незачем
export function placementFailed(items, first, unitId) {
  return items.filter((it) => it.placeUnit === unitId && it.uid in first && !first[it.uid]).length > PLACE_MISTAKES;
}

/* урок — ровно ошибки юнита (свежие, если их больше двенадцати), без добора: сколько на значке, столько
   заданий. Случайность — от юнита и списка ошибок: открыли снова — те же задания с теми же числами */
const strHash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; };
export function buildFix(learn, unitId, rand = null) {
  const ids = fixIds(learn, unitId).slice(-PRACTICE_MAX);
  return buildPractice(ids, rand || seeded(strHash(`${unitId}|${ids.join(',')}`)));
}

