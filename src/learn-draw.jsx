/* «НАРИСУЙ САМ» (docs/mechanics.md, «Нарисуй сам»; задания и проверка — src/learn/draws.js): ученик сам
   строит график юнита по условию. Наверху — условие шага, ниже — график (та же сцена, что у «Разбора
   графика», GraphStage), поверх — прозрачный слой, на котором ученик ставит точки (они прилипают к сетке,
   рядом — их координаты и пунктир к осям) или тянет кривую. «Проверить»: верно — нужная линия или точка
   появляется на графике по-настоящему и под ним — что это значит; ошибка — что не так и подсказка, можно
   ещё раз; вторая ошибка — график показывает, как надо, и урок идёт дальше. В конце — итоги, как после урока
   (ExtraResult из src/learn-extra-result.jsx): 15 опыта и монеты — один раз, под итогами — построенный график. */
import { SpecialShell, SpecialDesk, SpecialHead, SpecialLabel, useAnswerRun, useSpecialResume, resumedState } from './learn-special.jsx';
import { useActiveMs } from './learn-clock.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, ArrowLeft, ArrowRight, Check, RotateCcw, Lightbulb, Maximize2, Plus, Minus, Hand, Expand, Undo2, Paintbrush, Eraser, Calculator } from 'lucide-react';
import { CalcPad, CalcReveal } from './calc-pad.jsx';
import { Audio } from './MacroSimulator.jsx';
import { Button } from './ds.jsx';
import { GraphStage, GRAPH_CSS, W, H, M } from './learn-graph.jsx';
import { stageScene } from './graph-stage.jsx';

const PlaneViewer = React.lazy(() => import('./plane-view.jsx').then((m) => ({ default: m.PlaneViewer })));
import { CHARTS } from './textbook/charts.js';
import { DRAW_BY_ID, DRAW_XP, isDrawDone, checkTask, solveTask, snapTo, drawScene, drawTour, paintCoverage, PAINT_BRUSH, previewCurve } from './learn/draws.js';
import { gemDraw } from './learn/draw-gems.js';
import { tallyAnswer, streakNow, finishLesson, markDraw, countAnswers, markGem, hasGem, addStudySeconds } from './textbook/learn-state.js';
import { DIAMOND_COLOR } from './ds-tokens.js';
import { Sketch, SKETCH_CSS, SKETCH_QUERY } from './learn-sketch.jsx';
import { useMedia } from './ds-art.jsx';
import { ReportFlag, EXPLAIN_REASONS } from './learn-report.jsx';
import { ExtraResult, payExtra } from './learn-extra-result.jsx';
import { ZOOM_MAX, fullVb, zoomVb, panVb, pinchVb, vbZoom, vbString } from './lib/view-zoom.js';

const CSS = `
  .dl-task { padding: 14px 16px; margin-bottom: 12px; border-radius: 18px; background: var(--ds-card); border: 1px solid var(--ds-rule2);
    font: 400 16.5px/1.5 var(--ds-sans); animation: gl-rise .45s cubic-bezier(.2, .9, .3, 1) backwards; }
  /* выделенное в задании — просто жирным, как в уроке: без маркерной закраски (жалоба 19.11: «ужасная обводка и закраска текста») */
  .dl-task b { color: var(--ds-ink); font-weight: 700; }
  .dl-lead { margin: 0 0 8px; color: var(--ds-ink2); font-size: 15px; }
  .dl-how { display: block; margin-top: 6px; font: 600 13px var(--ds-sans); color: var(--ds-ink3); }
  .dl-wrap { position: relative; max-width: 560px; margin: 0 auto; }
  .dl-paint-chip { position: absolute; right: 10px; top: 10px; padding: 3px 10px; border-radius: 999px; font: 700 12.5px var(--ds-sans); font-variant-numeric: tabular-nums; color: var(--ds-ink); background: color-mix(in srgb, var(--g-blue) 14%, var(--ds-card)); border: 1px solid color-mix(in srgb, var(--g-blue) 35%, var(--ds-rule2)); pointer-events: none; }
  .dl-wrap .dl-ink { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; margin: 0; touch-action: none; cursor: crosshair;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .dl-wrap .dl-ink.shift { cursor: ew-resize; }
  /* ставим точку мышью — курсор только сама точка (она прилипает к сетке): перекрестие системы шло за мышью, а точка
     стояла на узле сетки — «точка в одном месте, а пунктир там, где мышка» (жалоба mwwztgrv, draw-prices) */
  .dl-wrap .dl-ink.placing { cursor: none; }
  /* ластик — кнопкой «Ластик» или правой кнопкой мыши: курсор-кольцо ластика, а не перекрестье (пункт владельца 24.11, п. 6) */
  .dl-wrap .dl-ink.erasing { cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 26 26'%3E%3Ccircle cx='13' cy='13' r='10' fill='%23fff' fill-opacity='.35' stroke='%2326201C' stroke-width='1.4'/%3E%3Ccircle cx='13' cy='13' r='11.4' fill='none' stroke='%23fff' stroke-width='1'/%3E%3C/svg%3E") 13 13, cell; }
  .dl-wrap .dl-ink.off { cursor: default; touch-action: auto; }
  .dl-coord { font: 700 11.5px var(--ds-sans); }
  /* алмазный уровень — тонкая линия цвета алмаза по рамке поля, без кольца и свечения вокруг (жалоба 21.11, draw-moncomp,
     алмаз: «эта обводка выглядит ужасно») */
  .dl-box[data-gem="true"] .gl-stage { border-color: color-mix(in srgb, ${DIAMOND_COLOR} 55%, var(--ds-rule2)); box-shadow: none; }
  .dl-gem-tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font: 700 11.5px var(--ds-sans); color: #fff; background: ${DIAMOND_COLOR}; flex: none; }
  .dl-table { margin: 10px 0 2px; border-collapse: collapse; font: 400 15px var(--ds-sans); font-variant-numeric: tabular-nums; }
  .dl-table th { padding: 4px 16px 4px 0; text-align: left; font: 600 12.5px var(--ds-sans); color: var(--ds-ink3); border-bottom: 1px solid var(--ds-rule2); }
  .dl-table td { padding: 4px 16px 4px 0; color: var(--ds-ink); border-bottom: 1px solid var(--ds-rule); }
  .dl-table td:first-child { color: var(--ds-ink3); }
  /* строка точек — переносится, а не уходит за край карточки задания во весь экран */
  .dl-table-side { margin: 8px 0 0; font-size: 14px; } .dl-table-side th, .dl-table-side td { padding: 3px 14px 3px 0; } .dl-table-side td:first-child { color: var(--ds-ink2); }
  .dl-shift { display: flex; align-items: center; gap: 10px; padding: 8px 12px 6px; font: 600 14px var(--ds-sans); color: var(--ds-ink2); }
  .dl-shift input { flex: 1; accent-color: var(--g-blue); }
  .dl-shift output { min-width: 7.5em; text-align: right; font-weight: 800; color: var(--ds-ink); font-variant-numeric: tabular-nums; }
  .dl-fb { scroll-margin: 90px 0 120px; margin-top: 14px; padding: 14px 16px; border-radius: 18px; font: 400 16px/1.5 var(--ds-sans);
    background: color-mix(in srgb, var(--ds-ok) 10%, var(--ds-card)); border: 1px solid color-mix(in srgb, var(--ds-ok) 30%, var(--ds-rule));
    animation: gl-rise .4s cubic-bezier(.2, .9, .3, 1) backwards; }
  .dl-fb.bad { background: color-mix(in srgb, var(--ds-warn, #D9822B) 11%, var(--ds-card)); border-color: color-mix(in srgb, var(--ds-warn, #D9822B) 35%, var(--ds-rule)); }
  .dl-fb.shown { background: color-mix(in srgb, var(--g-blue) 8%, var(--ds-card)); border-color: color-mix(in srgb, var(--g-blue) 26%, var(--ds-rule)); }
  .dl-fb b { font-weight: 800; }
  .dl-fb .dl-hint { display: flex; gap: 8px; margin-top: 6px; color: var(--ds-ink2); }
  .dl-fb .dl-hint svg { flex: none; margin-top: 3px; color: var(--g-gold); }
  .dl-pin { transition: transform .12s; }
  /* «На весь экран»: график — во весь экран, сверху условие, снизу кнопки (на телефоне сетка была мелкой) */
  .dl-box { position: relative; }
  .dl-box .gl-stage { position: relative; }
  /* над графиком, а не поверх него: поверх угла кнопка перехватывала касания точек */
  .dl-tools { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0 0 4px; }
  .dl-full-btn { display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 999px; white-space: nowrap; width: auto; line-height: 1;
    border: 1px solid var(--ds-rule2); background: color-mix(in srgb, var(--ds-card) 92%, transparent); color: var(--ds-ink2); font: 600 12.5px var(--ds-sans); cursor: pointer; }
  .dl-full-btn:hover { color: var(--ds-ink); border-color: var(--g-blue); }
  .dl-full-btn svg { width: 14px !important; height: 14px; flex: none; }
  .dl-full-btn[aria-pressed="true"] { color: #fff; background: var(--g-blue); border-color: var(--g-blue); }
  /* приближение: «−», сколько сейчас, «+»; приближено — ещё «Вписать» и «Двигать» */
  .dl-zoom { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .dl-zbtn { width: 30px; height: 30px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 999px; cursor: pointer;
    border: 1px solid var(--ds-rule2); background: var(--ds-card); color: var(--ds-ink2); }
  .dl-zbtn:not(:disabled):hover { color: var(--ds-ink); border-color: var(--g-blue); }
  .dl-zbtn:disabled { opacity: .4; cursor: default; }
  .dl-zlevel { min-width: 3.1em; text-align: center; font: 700 12.5px var(--ds-sans); color: var(--ds-ink2); font-variant-numeric: tabular-nums; }
  .dl-wrap.zoomed, .dl-wrap.zoomed > svg { overflow: hidden; }
  .dl-wrap .dl-ink.hand { cursor: grab; touch-action: none; }
  .dl-box.full { position: fixed; inset: 0; z-index: 60; background: var(--ds-paper); display: flex; flex-direction: column; gap: 6px;
    padding: calc(8px + env(safe-area-inset-top)) max(10px, calc((100vw - 1000px) / 2)) calc(8px + env(safe-area-inset-bottom)); }
  .dl-box.full .dl-mini { font: 400 14.5px/1.35 var(--ds-sans); max-height: min(9.5em, 26vh); overflow: auto; padding: 0 2px; flex: none; }
  .dl-box.full .dl-mini b { font-weight: 800; }
  @media (min-width: 720px) { .dl-box.full .dl-mini { font-size: 16px; } }
  /* график — по своим пропорциям и посередине свободного места: подписи не растягиваются, а пустота — бумага,
     а не белая карточка; крупнее, чем вдвое, не растёт — дальше приближают (docs/mechanics.md, «Нарисуй сам») */
  .dl-box.full .gl-stage { flex: 1; min-height: 0; display: flex; flex-direction: column; margin: 0; padding: 0; background: none; border: 0; box-shadow: none; }
  .dl-box.full .dl-fit { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; overflow: hidden; }
  .dl-box.full .dl-tools { margin: 0; flex: none; max-width: 100%; }
  .dl-box.full .dl-wrap { flex: none; max-width: none; margin: 0; background: var(--ds-card); border: 1px solid var(--ds-rule2); border-radius: 16px; overflow: hidden; }
  .dl-box.full .dl-wrap > svg { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; margin: 0; }
  .dl-box.full .dl-ink { touch-action: none; }
  @media (max-height: 520px) { .dl-box.full .dl-mini { max-height: 2.8em; font-size: 13.5px; } }
  .dl-box.full .dl-mini-fb { font: 600 14px/1.35 var(--ds-sans); padding: 6px 10px; border-radius: 10px; background: color-mix(in srgb, var(--ds-ok) 10%, var(--ds-card)); }
  .dl-box.full .dl-mini-fb.bad { background: color-mix(in srgb, var(--ds-warn, #D9822B) 12%, var(--ds-card)); }
  .dl-full-row { display: flex; gap: 8px; }
  .dl-fhead { display: flex; align-items: center; gap: 10px; flex: none; }
  .dl-fstep { font: 800 13px var(--ds-sans); letter-spacing: .06em; text-transform: uppercase; color: var(--g-blue); }
  .dl-fdots { display: flex; gap: 5px; flex: 1; } .dl-fdots i { width: 9px; height: 9px; border-radius: 50%; background: var(--ds-rule2); }
  .dl-fdots i.on { background: var(--g-blue); transform: scale(1.2); } .dl-fdots i.ok { background: var(--ds-ok); }
  .dl-pts { display: flex; flex-wrap: wrap; gap: 6px; flex: none; }
  .dl-pt { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px 4px 10px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--g-blue) 40%, var(--ds-rule2));
    background: color-mix(in srgb, var(--g-blue) 8%, var(--ds-card)); color: var(--ds-ink); font: 600 13px var(--ds-mono, monospace); cursor: pointer; }
  .dl-pt:hover { border-color: var(--ds-bad); } .dl-pt svg { opacity: .6; }
  .dl-box.full .dl-ink:focus-visible { outline: 3px solid var(--g-blue); outline-offset: -3px; }
  .dl-full-btn:disabled { opacity: .45; cursor: default; }
  .dl-full-row > :last-child { flex: 1; }
  /* Редизайн 18.11 (жалобы mwm30dxk и mwm31hpr, draw-inflation: «кнопки на весь экран не по стилю», «почему тут страшное
     открытие на весь экран, а не красивое современное, как с числовой плоскостью»). Одна система кнопок с числовой
     плоскостью (src/plane-view.jsx): 36 px, скругление 12, карточка с рамкой; масштаб — одной капсулой «− ×1,0 +». */
  .dl-full-btn { height: 36px; padding: 0 12px; border-radius: 12px; gap: 6px; font: 600 13px var(--ds-sans); background: var(--ds-card);
    box-shadow: 0 1px 0 color-mix(in srgb, var(--ds-ink) 6%, transparent); transition: border-color .15s, background .15s, transform .12s; }
  .dl-full-btn:active:not(:disabled) { transform: scale(.96); }
  .dl-full-btn svg { width: 15px !important; height: 15px; }
  .dl-full-btn.accent { color: var(--g-blue); border-color: color-mix(in srgb, var(--g-blue) 45%, var(--ds-rule2)); }
  .dl-full-btn.accent:hover { background: color-mix(in srgb, var(--g-blue) 8%, var(--ds-card)); }
  .dl-seg { display: inline-flex; align-items: stretch; height: 36px; border: 1px solid var(--ds-rule2); border-radius: 12px; background: var(--ds-card); overflow: hidden;
    box-shadow: 0 1px 0 color-mix(in srgb, var(--ds-ink) 6%, transparent); }
  .dl-seg .dl-zbtn { width: 38px; height: auto; border: 0; border-radius: 0; background: none; }
  .dl-seg .dl-zbtn:not(:disabled):hover { background: color-mix(in srgb, var(--g-blue) 10%, transparent); color: var(--g-blue); }
  .dl-seg .dl-zlevel { display: grid; place-items: center; min-width: 3.6em; border-left: 1px solid var(--ds-rule2); border-right: 1px solid var(--ds-rule2); font: 700 12.5px var(--ds-mono, monospace); }
  .dl-tools { gap: 8px; margin: 0 0 8px; }
  .dl-zoom { gap: 8px; }
  /* во весь экран — как числовая плоскость: шапка с названием, шагом и крестиком; задание — карточкой с полосой темы;
     поле — крупной карточкой с тенью; внизу — «Сбросить» и «Проверить» */
  .dl-box.full { gap: 10px; animation: dl-full-in .22s ease-out;
    background: radial-gradient(120% 70% at 50% -20%, color-mix(in srgb, var(--g-blue) 10%, var(--ds-paper)), var(--ds-paper) 62%), var(--ds-paper); }
  @keyframes dl-full-in { from { opacity: 0; } }
  .dl-fhead { gap: 10px; min-height: 40px; }
  .dl-ftitle { flex: 1; min-width: 0; font: 800 15px/1.25 var(--ds-sans); color: var(--ds-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dl-ftitle small { display: block; font: 800 10.5px var(--ds-sans); letter-spacing: .12em; text-transform: uppercase; color: var(--ds-ink3); }
  .dl-fstep { padding: 5px 10px; border-radius: 999px; font-size: 12px; background: color-mix(in srgb, var(--g-blue) 12%, var(--ds-card)); white-space: nowrap; }
  .dl-fdots { flex: none; }
  .dl-fclose { width: 40px; height: 40px; flex: none; display: grid; place-items: center; padding: 0; border-radius: 12px; cursor: pointer; border: 1px solid var(--ds-rule2);
    background: var(--ds-card); color: var(--ds-ink); transition: border-color .15s, transform .12s; }
  .dl-fclose:hover { border-color: var(--g-blue); } .dl-fclose:active { transform: scale(.92); }
  .dl-box.full .dl-mini { padding: 10px 14px; border-radius: 14px; background: var(--ds-card); border: 1px solid var(--ds-rule2); border-left: 4px solid var(--g-blue); }
  .dl-box.full .dl-wrap { border-radius: 18px; box-shadow: 0 22px 44px -30px rgba(0,0,0,.5); }
  .dl-box.full .dl-full-row { align-items: stretch; }
  @media (max-width: 560px) { .dl-fdots { display: none; } .dl-ftitle { font-size: 14px; } }
  @media (prefers-reduced-motion: reduce) { .dl-task, .dl-fb, .dl-box.full { animation: none; } }
`;

const rich = (t) => String(t).split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <React.Fragment key={i}>{p}</React.Fragment>));
const fmt = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const HOW = {
  line: 'Проведите линию: нажмите в первой точке и протяните до второй — или нажмите в двух местах. Точки прилипают к сетке; точку можно перетащить, а касанием — убрать.',
  points: 'Каждая строка таблицы — точка на графике; точки прилипают к сетке, их можно перетащить, а касанием — убрать.',
  point: 'Нажмите на график — точку можно перетащить, а касанием — убрать.',
  shift: 'Потяните график пальцем или мышью вбок — или двигайте ползунок под ним.',
  area: 'Нажмите внутрь нужной области.',
};

export default function DrawLesson({ id, learn, update, onClose, gem = false }) {
  // алмаз — свой график и свои шаги (src/learn/draw-gems.js), а не обычный урок с одной попыткой
  const d = useMemo(() => (gem ? gemDraw(DRAW_BY_ID[id]) : DRAW_BY_ID[id]), [id, gem]);
  const tour = useMemo(() => (d ? drawTour(d) : null), [d]);
  // вышли посреди задания — продолжаем с того же шага (learn-special.jsx)
  const resume = useSpecialResume('draw', id, gem);
  const was = resumedState(resume);
  // первые попытки шагов (отрезки полосы прогресса) — переживают выход, как и серия
  const run = useAnswerRun(was ? was.run || 0 : streakNow(learn || {}), was ? was.log || [] : [], (ok) => { if (update) update((st) => tallyAnswer(st, ok)); });
  const [i, setI] = useState(() => (was ? was.i : 0));
  const [phase, setPhase] = useState('task'); // task → done
  const [ptsNow, setPts] = useState([]);
  /* назад — к прошлому шагу (пункт владельца 22.11, п. 7: «в особых уроках нельзя вернуться»): шаг открывается для просмотра —
     условие, решение на графике и что оно значит; рисовать на нём нельзя, «Вернуться» — к текущему шагу */
  const [peekI, setPeekI] = useState(null);
  /* «закрасить область»: pts — точки мазков, у каждой s — номер мазка; tool — кисть или ластик (пункт владельца 18.11: «нельзя
     стирать накрашенное, и когда красишь — почему-то точка, а не кисточка»); history — снимки до каждого мазка (для «Отменить») */
  const strokes = useRef(0);
  const history = useRef([]);
  const [tool, setTool] = useState('brush');
  // стирают правой кнопкой мыши — на это время курсор ластика
  const [rightErase, setRightErase] = useState(false);
  const [v, setV] = useState(0);
  const [hover, setHover] = useState(null);
  const [calc, setCalc] = useState(false);
  const [tries, setTries] = useState(0);
  const [resNow, setRes] = useState(null); // { ok, why } | { shown: true }
  const [result, setResult] = useState(null); // итоги урока: опыт, монеты, выплаты
  const firstTry = useRef(was ? was.firstTry || 0 : 0);
  const activeMs = useActiveMs(was ? was.ms || 0 : 0);
  /* место — с первого решённого шага, как у урока («вышли после первого ответа — урок сохраняется»): решённый шаг сохраняется
     как пройденный (продолжим со следующего), чтобы первая попытка не засчиталась дважды */
  useEffect(() => {
    if (phase === 'done') { resume.drop(); return; }
    const at = resNow && (resNow.ok || resNow.shown) && d && i + 1 < d.tasks.length ? i + 1 : i;
    if (at > 0) resume.save({ pos: at, i: at, firstTry: firstTry.current, run: run.current(), log: run.currentLog(), ms: activeMs() });
  }, [i, phase, resNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const root = useRef(null);
  const ink = useRef(null);
  const drag = useRef(null);
  const fb = useRef(null);
  const [already] = useState(() => isDrawDone(learn, id));
  // ПК с мышью: поля по бокам — черновик, как в уроке и в разборе графика (жалоба 19.11, draw-revenue: «тут нет режима рисования»)
  const sketch = useMedia(SKETCH_QUERY);
  /* «На весь экран»: свой слой поверх урока; где можно — ещё и полноэкранный режим браузера с поворотом в альбомный */
  const [full, setFull] = useState(false);
  /* на весь экран (пункт владельца 15.11: «раскрытие на весь экран всё ещё отвратительное — полный редизайн и куча
     фич»): задание сворачивается, перекрестие к осям, список точек с удалением, «Отменить» (Ctrl+Z), клавиатура */
  const undoRef = useRef(() => {});
  const fullRef = useRef(false);
  fullRef.current = full;
  /* приближение графика (docs/mechanics.md, «Нарисуй сам»): окно viewBox у обоих слоев — графика и поля точек,
     поэтому точки ставятся туда же, куда смотрит ученик (getScreenCTM учитывает окно). Щипок двумя пальцами,
     колёсико (во весь экран; в уроке — щипок тачпада), «+» / «−»; приближенное двигают «Двигать» или средней кнопкой */
  const [vb, setVbState] = useState(() => fullVb(W, H));
  const vbRef = useRef(vb);
  const setVb = (nv) => { vbRef.current = nv; setVbState(nv); };
  const [handOn, setHand] = useState(false);
  const wrap = useRef(null);
  const fitArea = useRef(null);
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const pan = useRef(null);
  const lockTouch = useRef(false); // после щипка, пока не убраны все пальцы, — не рисуем
  /* «На весь экран» — числовая плоскость, как в «Разборе графика» (src/plane-view.jsx): задание и кнопки — в панели сбоку */
  const goFull = () => { Audio.play('click'); setHover(null); setPeekI(null); setFull(true); };
  const peekBack = () => { Audio.play('paper'); setHover(null); setPeekI((p) => (p == null ? i - 1 : Math.max(0, p - 1))); };
  const peekForward = () => { Audio.play('paper'); setPeekI((p) => (p == null || p + 1 >= i ? null : p + 1)); };
  const leaveFull = () => { setHover(null); drag.current = null; setFull(false); };
  useEffect(() => { if (root.current) root.current.scrollTo({ top: 0 }); }, [i, phase]);
  // ответ проверен — разбор под графиком в поле зрения (на телефоне он уходил под нижнюю панель)
  useEffect(() => { if (resNow && fb.current && fb.current.scrollIntoView) fb.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [resNow]);
  // Esc во весь экран — сначала сворачивает график, а не закрывает урок
  useEffect(() => { const esc = (e) => { if (e.key !== 'Escape') return; if (fullRef.current) setFull(false); else onClose(); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [onClose]);
  // на весь экран: Ctrl+Z — отменить последнюю точку или мазок
  useEffect(() => {
    if (!full) return undefined;
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'я')) { e.preventDefault(); undoRef.current(); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [full]);
  // колёсико: во весь экран — приближает к курсору; в уроке — только щипок тачпада (ctrl), иначе листает страницу.
  // Щипок тачпада в Safari — gesture-события
  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const at = (e) => { const svg = ink.current; if (!svg || !svg.getScreenCTM) return null; return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); };
    const wheel = (e) => {
      if (!fullRef.current && !e.ctrlKey) return;
      e.preventDefault();
      const p = at(e); if (!p) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      setVb(zoomVb(vbRef.current, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y, W, H));
    };
    let gs = 1;
    const gStart = (e) => { e.preventDefault(); gs = 1; };
    const gChange = (e) => { e.preventDefault(); const p = at(e); if (!p) return; const f = e.scale / gs; gs = e.scale; setVb(zoomVb(vbRef.current, f, p.x, p.y, W, H)); };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', gStart, { passive: false });
    el.addEventListener('gesturechange', gChange, { passive: false });
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('gesturestart', gStart); el.removeEventListener('gesturechange', gChange); };
  }, [phase, i]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return null;
  const n = d.tasks.length;
  const peeking = peekI != null && phase !== 'done';
  const viewI = peeking ? peekI : i;
  const t = d.tasks[Math.min(viewI, n - 1)];
  // на прошлом шаге — его решение, без точек текущего шага
  const res = peeking ? { shown: true, peek: true } : resNow;
  const pts = peeking ? [] : ptsNow;
  const resolved = !!res && (res.ok || res.shown);
  const liveValues = d.chart === 'cournot' && !resolved ? t.values : null;
  const sc = drawScene(d, liveValues || {});
  const graphInfo = d.chart === 'cournot'
    ? 'Оси q₁, q₂. Реакции: 2q₁ + q₂ = ' + (d.attrs.a - (t.values?.c1 ?? d.attrs.c1)) + ', q₁ + 2q₂ = ' + (d.attrs.a - (t.values?.c2 ?? d.attrs.c2)) + '.'
    : JSON.stringify({ chart:d.chart, parameters:{...d.attrs,...t.values}, x:sc.xDomain, y:sc.yDomain });
  const [x0, x1] = sc.xDomain; const [y0, y1] = sc.yDomain;
  /* отображение «данные → точки рисунка»: в уроке — окно viewBox графика, на весь экран — числовая плоскость (withPlane) */
  let sx = (x) => M.l + ((x - x0) / (x1 - x0)) * (W - M.l - M.r);
  let sy = (y) => H - M.b - ((y - y0) / (y1 - y0)) * (H - M.t - M.b);
  let axB = H - M.b; let axL = M.l; let clipId = `dlc${id}`; let rightEdge = null;
  const ctl = t.do === 'shift' ? CHARTS[d.chart].controls(d.attrs).find((c) => c.id === t.control) : null;
  const clampV = (x) => (ctl ? Math.max(ctl.min, Math.min(ctl.max, Math.round(x / d.snap[0]) * d.snap[0])) : x);
  // сколько точек ставит ученик: линия — две, таблица — по строке, точка и площадь — одну
  const maxPts = t.do === 'line' ? 2 : t.do === 'points' ? t.at.length : t.do === 'area' ? Infinity : 1;
  // ответ ученика в виде, который понимает checkTask
  const answer = t.do === 'line' ? (pts.length === 2 ? { a: pts[0], b: pts[1] } : null) : t.do === 'points' ? (pts.length === maxPts ? { ps: pts } : null)
    : t.do === 'shift' ? { v } : t.do === 'area' ? (pts.length ? { paint: pts } : null) : pts.length ? { p: pts[0] } : null;
  const ready = t.do === 'shift' ? v !== 0 : t.do === 'area' ? pts.length > 0 : pts.length === maxPts;
  // сколько области уже закрашено — подпись под графиком
  const cov = t.do === 'area' && pts.length ? paintCoverage(d, t, pts) : null;
  // кисть на экране: радиус в долях осей → в точках поля (по ширине и по высоте)
  let brushPx = PAINT_BRUSH * Math.min(W - M.l - M.r, H - M.t - M.b);
  const z = vbZoom(vb, W);
  const zoomed = z > 1.01;
  const hand = handOn && zoomed;
  let pz = vb.w / W; // точки, подписи и пунктир — одного размера на экране при любом приближении
  rightEdge = vb.x + vb.w;
  const zoomBy = (f) => { Audio.play('tick'); const c = vbRef.current; setVb(zoomVb(c, f, c.x + c.w / 2, c.y + c.h / 2, W, H)); };
  const zoomFit = () => { Audio.play('tick'); setVb(fullVb(W, H)); setHand(false); };
  const vbAt = (cx, cy) => new DOMPoint(cx, cy).matrixTransform(ink.current.getScreenCTM().inverse());
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    const m = vbAt((a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch.current = { v0: vbRef.current, d0: Math.hypot(a.x - b.x, a.y - b.y), m0: { x: m.x, y: m.y } };
  };

  // экран → данные графика: viewBox слоя совпадает со сценой, getScreenCTM учитывает масштаб
  const toData = (e) => {
    const svg = ink.current; if (!svg || !svg.getScreenCTM) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const x = x0 + ((p.x - M.l) / (W - M.l - M.r)) * (x1 - x0);
    const y = y0 + ((H - M.b - p.y) / (H - M.t - M.b)) * (y1 - y0);
    return { x: Math.max(x0, Math.min(x1, x)), y: Math.max(y0, Math.min(y1, y)) };
  };
  const place = (raw) => (t.do === 'area' ? { x: Math.round(raw.x), y: Math.round(raw.y) } : snapTo(d, raw));
  // на время вызова — отображение числовой плоскости P (точки экрана): рисунок и касания считаются в её пикселях
  const withPlane = (P, w, fn) => {
    const keep = [sx, sy, pz, brushPx, axB, axL, clipId, rightEdge];
    sx = P.x; sy = P.y; pz = 1; brushPx = PAINT_BRUSH * Math.min(Math.abs(P.x(x1) - P.x(x0)), Math.abs(P.y(y0) - P.y(y1)));
    axB = P.y(Math.max(0, y0)); axL = P.x(Math.max(0, x0)); clipId = `dlp${id}`; rightEdge = w;
    try { return fn(); } finally { [sx, sy, pz, brushPx, axB, axL, clipId, rightEdge] = keep; }
  };
  const touch = () => { if (res && !resolved) setRes(null); };
  const down = (e) => {
    if (!ink.current || !ink.current.getScreenCTM) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* старый браузер */ }
    // второй палец — щипок: то, что успел сделать первый (точка, сдвиг), отменяется
    if (pointers.current.size >= 2) {
      e.preventDefault();
      const dr = drag.current;
      if (dr && dr.before) setPts(dr.before);
      if (dr && t.do === 'shift' && dr.v != null) setV(dr.v);
      drag.current = null; pan.current = null; lockTouch.current = true; setHover(null);
      startPinch();
      return;
    }
    // «Двигать» или средняя кнопка мыши — сдвигаем приближенный график, точки не ставим
    if (zoomed && (hand || e.button === 1)) { e.preventDefault(); pan.current = { x: e.clientX, y: e.clientY, v0: vbRef.current }; return; }
    if (resolved || phase !== 'task') return;
    const raw = toData(e); if (!raw) return;
    e.preventDefault();
    downAt(raw, e);
  };
  // касание в точке данных raw — общее для графика в уроке и для плоскости на весь экран
  function downAt(raw, e) {
    touch();
    if (t.do === 'shift') { drag.current = { x: raw.x, v }; return; }
    // закрасить область: новый мазок с этой точки
    if (t.do === 'area') {
      history.current = [...history.current, pts];
      // ластик — кнопкой «Ластик» или правой кнопкой мыши, как в Paint (жалоба 21.11)
      if (tool === 'erase' || (e && e.button === 2 && e.pointerType === 'mouse')) { setPts(eraseAt(pts, raw)); drag.current = { erase: true, before: pts }; if (tool !== 'erase') setRightErase(true); return; }
      strokes.current += 1; setPts([...pts, { ...raw, s: strokes.current }]); drag.current = { paint: true, before: pts }; return;
    }
    const p = place(raw);
    // касание прямо в поставленную точку: отпустили, не сдвинув, — точка убирается; потянули — едет за пальцем
    const near = pts.map((q, k) => ({ k, dd: Math.hypot(sx(q.x) - sx(raw.x), sy(q.y) - sy(raw.y)) })).sort((a, b) => a.dd - b.dd)[0];
    const onPin = t.do !== 'area' && near && near.dd < 16 * pz;
    if (onPin) { drag.current = { k: near.k, x: e.clientX, y: e.clientY, tap: true, before: pts }; return; }
    if (t.do === 'line' || t.do === 'points') {
      // все уже стоят — переставляем ближнюю
      const k = near && pts.length >= maxPts ? near.k : pts.length;
      const next = [...pts]; next[k] = p; setPts(next);
      /* линия с первой точки — протягивается (пункт ученика 17.11: «тут нет рисования»): ведёте от первой точки, вторая едет
         за пальцем; отпустили на месте — осталась одна точка, как при касании */
      drag.current = t.do === 'line' && pts.length === 0 ? { k, before: pts, stretch: true, x: e.clientX, y: e.clientY } : { k, before: pts };
    } else { setPts([p]); drag.current = { k: 0, before: pts }; }
    Audio.play('tick');
  }
  const move = (e) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const r = ink.current.getBoundingClientRect();
      setVb(pinchVb(pinch.current.v0, pinch.current.d0, pinch.current.m0, Math.hypot(a.x - b.x, a.y - b.y), ((a.x + b.x) / 2 - r.left) / r.width, ((a.y + b.y) / 2 - r.top) / r.height, W, H));
      return;
    }
    if (pan.current) { const r = ink.current.getBoundingClientRect(); setVb(panVb(pan.current.v0, e.clientX - pan.current.x, e.clientY - pan.current.y, r.width, W, H)); return; }
    if (lockTouch.current) return;
    const raw = toData(e); if (!raw) return;
    moveAt(raw, e);
  };
  function moveAt(raw, e) {
    if (!drag.current) { if (e.pointerType === 'mouse' && !resolved && !hand && t.do !== 'shift') setHover(t.do === 'area' ? raw : place(raw)); return; }
    if (drag.current.erase) { setHover(raw); setPts((prev) => eraseAt(prev, raw)); return; }
    if (t.do === 'shift') { setV(clampV(drag.current.v + (raw.x - drag.current.x))); return; }
    /* мазок кистью: точка — когда кисть ушла хотя бы на пятую часть своего радиуса. Быстрое движение даёт между событиями
       большой прыжок — мазок рвался на отдельные круги (жалоба 29.11, mx0kvfng); теперь промежуток заполняется точками
       через полрадиуса — линия сплошная, как кистью */
    if (drag.current.paint) {
      setHover(raw);
      setPts((prev) => {
        const last = prev[prev.length - 1]; const s = strokes.current;
        if (!last || last.s !== s) return [...prev, { ...raw, s }];
        const d = Math.hypot((raw.x - last.x) / (x1 - x0), (raw.y - last.y) / (y1 - y0));
        if (d < PAINT_BRUSH / 5) return prev;
        const n = d > PAINT_BRUSH * 0.6 ? Math.min(60, Math.ceil(d / (PAINT_BRUSH * 0.5))) : 1;
        const fill = Array.from({ length: n - 1 }, (_, i) => ({ x: last.x + ((raw.x - last.x) * (i + 1)) / n, y: last.y + ((raw.y - last.y) * (i + 1)) / n, s }));
        return [...prev, ...fill, { ...raw, s }];
      });
      return;
    }
    // протягивание линии: палец ушёл от первой точки — появилась вторая, дальше она едет за ним
    if (drag.current.stretch) {
      if (Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) < 12) return;
      const p2 = place(raw);
      setPts((prev) => [prev[0], p2]); drag.current = { k: 1, before: drag.current.before, drawn: true }; setHover(null);
      return;
    }
    // от касания точки — в перетаскивание, только когда палец сдвинулся заметно
    if (drag.current.tap) { if (Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) < 6) return; drag.current = { k: drag.current.k, before: drag.current.before }; }
    const p = place(raw); const k = drag.current.k;
    setPts((prev) => { const next = [...prev]; next[k] = p; return next; });
  }
  const release = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (!pointers.current.size) { pan.current = null; lockTouch.current = false; }
  };
  const up = (e) => {
    const wasLocked = lockTouch.current || !!pan.current;
    release(e);
    const dr = drag.current; drag.current = null; setRightErase(false);
    if (!wasLocked && dr && dr.tap) { Audio.play('tick'); setPts((prev) => prev.filter((_, j) => j !== dr.k)); }
  };
  const cancel = (e) => { release(e); drag.current = null; setRightErase(false); };

  const check = () => {
    if (!ready || resolved) return;
    const r = checkTask(d, t, answer);
    setHover(null);
    if (r.ok) {
      if (tries === 0) { firstTry.current += 1; run.answer(true); }
      Audio.play('coin'); setRes({ ok: true }); return;
    }
    if (tries === 0) run.answer(false);
    Audio.play('down');
    // алмазный уровень — одна попытка: ошибка — сразу «вот как надо» (docs/mechanics.md, «Особые уроки юнита»)
    if (tries >= 1 || gem) { setRes({ shown: true, why: r.why }); setTries(tries + 1); return; }
    setTries(1); setRes({ ok: false, why: r.why });
  };
  const finish = () => {
    Audio.play('register');
    const right = firstTry.current; const accuracy = Math.round((right / n) * 100);
    const seconds = activeMs() / 1000;
    if (gem && update) {
      // алмаз — все шаги с первой (и единственной) попытки; опыт и монеты — за первый взятый
      const won = right === n; const had = hasGem(learn, id);
      const apply = (s) => { const t = countAnswers(s, right, n); return won && !had ? markGem(finishLesson(t, null, { xp: DRAW_XP, accuracy: 100, seconds, kind: 'draw', extra: { fresh: false } }), id) : addStudySeconds(t, seconds); };
      const pay = payExtra(learn, update, apply, { id, diamond: true, won, gem: had, accuracy });
      setResult({ xp: won && !had ? DRAW_XP : 0, right, total: n, ms: activeMs(), diamond: true, won, replay: won && had, ...pay });
      setPhase('done');
      return;
    }
    // шаги, верные с первой попытки, — в задание дня «N верных ответов», и при повторе (docs/mechanics.md);
    // впервые — опыт и монеты, как за урок, и всё, что урок выполнил (settle)
    const apply = (s) => { const t = countAnswers(s, right, n); return already ? addStudySeconds(t, seconds) : markDraw(finishLesson(t, null, { xp: DRAW_XP, accuracy, seconds, kind: 'draw', extra: { fresh: true } }), id); };
    const pay = update ? payExtra(learn, update, apply, { id, fresh: !already, accuracy }) : { coins: 0, gains: [], streakUp: 0 };
    setResult({ xp: already ? 0 : DRAW_XP, right, total: n, ms: activeMs(), replay: already, ...pay });
    setPhase('done');
  };
  const next = () => {
    if (i >= n - 1) { finish(); return; }
    Audio.play('paper');
    setCalc(false); setI(i + 1); setPts([]); strokes.current = 0; history.current = []; setTool('brush'); setV(0); setTries(0); setRes(null); setHover(null); setVb(fullVb(W, H)); setHand(false);
  };
  const reset = () => { Audio.play('tick'); if (pts.length) history.current = [...history.current, pts]; setPts([]); setV(0); touch(); };

  // что видно на графике: решено — шаг вперёд (новое появляется), иначе — как было плюс то, что нужно шагу
  const k = phase === 'done' ? n : viewI + (resolved ? 1 : 0);
  const sol = res && res.shown ? solveTask(d, t) : null;
  const testAnswerOf = () => { const s = solveTask(d, t); return JSON.stringify(s.v != null ? { v: s.v } : s.paint ? { pts: s.paint.map((q) => [sx(q.x), sy(q.y)]) } : { pts: (s.ps || (s.a ? [s.a, s.b] : [s.p])).map((q) => [sx(snapTo(d, q).x), sy(snapTo(d, q).y)]) }); };
  const mine = res && res.shown ? 'var(--g-rust)' : 'var(--g-blue)';
  // расстояние в долях осей; ластик убирает мазки в круге кисти; мазок рисуется кусками — там, где ластик прошёл, разрыв
  const nd = (a, b) => Math.hypot((a.x - b.x) / (x1 - x0), (a.y - b.y) / (y1 - y0));
  function eraseAt(list, q) { return list.filter((p) => nd(p, q) > PAINT_BRUSH * 1.15); }
  function paintSegments(list) {
    const out = []; let cur = null;
    for (const p of list) {
      if (cur && cur.s === p.s && nd(cur.pts[cur.pts.length - 1], p) <= PAINT_BRUSH * 0.9) cur.pts.push(p);
      else { cur = { s: p.s, pts: [p] }; out.push(cur.pts); }
    }
    return out;
  }
  const coordLabel = (q) => `${fmt(q.x)}; ${fmt(q.y)}`;
  const undoPt = () => {
    if (resolved || (!pts.length && !(t.do === 'area' && history.current.length))) return; Audio.play('tick'); touch();
    // закрашивание — отменяется весь последний мазок или ластик (снимок до него)
    if (t.do === 'area') { const prev = history.current[history.current.length - 1] || []; history.current = history.current.slice(0, -1); setPts(prev); return; }
    setPts(pts.slice(0, -1));
  };
  undoRef.current = undoPt;
  const dropPt = (k) => { if (resolved) return; Audio.play('tick'); touch(); setPts(pts.filter((_, j) => j !== k)); };
  // перекрестие: от точки под курсором — пунктир к осям и значения на них
  const cross = (q) => {
    const cx = sx(q.x); const cy = sy(q.y);
    const tag = (x, y, text, anchor) => (
      <g key={text + anchor}><rect x={anchor === 'end' ? x - (text.length * 7.4 + 10) * pz : x - (text.length * 3.7 + 5) * pz} y={y - 11 * pz} width={(text.length * 7.4 + 10) * pz} height={20 * pz} rx={6 * pz} fill="var(--g-blue)" />
        <text x={anchor === 'end' ? x - 5 * pz : x} y={y + 4 * pz} fontSize={12.5 * pz} fontWeight="700" fill="#fff" textAnchor={anchor}>{text}</text></g>
    );
    return (
      <g pointerEvents="none" data-testid="draw-cross">
        <line x1={cx} x2={cx} y1={cy} y2={axB} stroke="var(--g-blue)" strokeWidth={1.4 * pz} strokeDasharray={`${4 * pz} ${4 * pz}`} />
        <line x1={axL} x2={cx} y1={cy} y2={cy} stroke="var(--g-blue)" strokeWidth={1.4 * pz} strokeDasharray={`${4 * pz} ${4 * pz}`} />
        {tag(cx, H - M.b + 14 * pz, fmt(q.x), 'middle')}
        {tag(M.l - 2 * pz, cy, fmt(q.y), 'end')}
      </g>
    );
  };
  // у правого края окна подпись — слева от точки
  const nearRight = (q) => sx(q.x) > rightEdge - 80 * pz;
  const pin = (q, key, col, label) => (
    <g key={key} className="dl-pin" data-pin={key}>
      <line x1={sx(q.x)} x2={sx(q.x)} y1={sy(q.y)} y2={axB} stroke={col} strokeOpacity=".45" strokeWidth={pz} strokeDasharray={`${3 * pz} ${4 * pz}`} />
      <line x1={sx(q.x)} x2={axL} y1={sy(q.y)} y2={sy(q.y)} stroke={col} strokeOpacity=".45" strokeWidth={pz} strokeDasharray={`${3 * pz} ${4 * pz}`} />
      <circle cx={sx(q.x)} cy={sy(q.y)} r={6.5 * pz} fill="var(--ds-card)" stroke={col} strokeWidth={3 * pz} />
      {label && <text className="dl-coord" style={{ fontSize: `${11.5 * pz}px` }} x={sx(q.x) + (nearRight(q) ? -10 : 10) * pz} y={sy(q.y) - 10 * pz} textAnchor={nearRight(q) ? 'end' : 'start'} fill={col} stroke="var(--ds-card)" strokeWidth={4 * pz} paintOrder="stroke">{label}</text>}
    </g>
  );
  // линия через две точки ученика — до краёв поля, пунктиром: видно, куда она пойдёт; у кривой (сложный процент,
  // выручка, издержки) — той же формы, что нужная кривая (previewCurve в src/learn/draws.js)
  const targetCurve = t.do === 'line' ? (drawScene(d, t.values || {}).curves || []).find((c) => c.id === t.el) : null;
  const curvePath = (a, b) => {
    const cp = previewCurve(targetCurve, a, b, [x0, x1]);
    return cp ? cp.map((q, k) => `${k ? 'L' : 'M'}${sx(q.x).toFixed(1)},${sy(q.y).toFixed(1)}`).join(' ') : null;
  };
  const through = () => {
    if (t.do !== 'line' || pts.length !== 2 || (pts[0].x === pts[1].x && pts[0].y === pts[1].y)) return null;
    const cd = curvePath(pts[0], pts[1]);
    if (cd) return <path d={cd} fill="none" stroke={mine} strokeWidth={2.2 * pz} strokeDasharray={`${7 * pz} ${6 * pz}`} strokeOpacity=".75" clipPath={`url(#${clipId})`} data-testid="draw-through" data-shape="curve" />;
    const [a, b] = pts; const dx = b.x - a.x; const dy = b.y - a.y;
    const far = 4 * Math.max(x1 - x0, y1 - y0) / Math.max(1e-9, Math.hypot(dx, dy));
    const p = { x: a.x - dx * far, y: a.y - dy * far }; const q = { x: a.x + dx * far, y: a.y + dy * far };
    return <line x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke={mine} strokeWidth={2.2 * pz} strokeDasharray={`${7 * pz} ${6 * pz}`} strokeOpacity=".75" clipPath={`url(#${clipId})`} data-testid="draw-through" data-shape="line" />;
  };

  // слой ученика: точки, линия-подсказка, мазки, решение — в отображении sx / sy (в уроке — viewBox, на весь экран — плоскость)
  const solveViewOf = () => (sol && !sol.paint ? (sol.ps || (sol.a ? [sol.a, sol.b] : sol.p ? [sol.p] : [])).map((q) => [Math.round(sx(q.x) * 10) / 10, Math.round(sy(q.y) * 10) / 10]) : []);
  const inkContent = (plane = false) => (
    <>
      <defs><clipPath id={clipId}><rect x={Math.min(sx(x0), sx(x1))} y={Math.min(sy(y0), sy(y1))} width={Math.abs(sx(x1) - sx(x0))} height={Math.abs(sy(y0) - sy(y1))} /></clipPath></defs>
      {/* сетка — в самом графике (GraphStage, grid): линии через шаг задания, подписи — только на них */}
      {!res?.ok && through()}
      {plane ? null : full && hover && !resolved && t.do !== 'shift' && cross(hover)}
      {/* одна точка линии стоит — к курсору тянется пунктирная «резинка»: видно, какая выйдет линия */}
      {t.do === 'line' && pts.length === 1 && hover && !drag.current && !resolved && (curvePath(pts[0], hover)
        ? <path d={curvePath(pts[0], hover)} fill="none" stroke={mine} strokeWidth={2.4 * pz} strokeDasharray={`${6 * pz} ${5 * pz}`} strokeLinecap="round" opacity=".6" pointerEvents="none" clipPath={`url(#${clipId})`} data-testid="draw-rubber" />
        : <line x1={sx(pts[0].x)} y1={sy(pts[0].y)} x2={sx(hover.x)} y2={sy(hover.y)} stroke={mine} strokeWidth={2.4 * pz} strokeDasharray={`${6 * pz} ${5 * pz}`} strokeLinecap="round" opacity=".6" pointerEvents="none" data-testid="draw-rubber" />)}
      {hover && !drag.current && pts.length < maxPts && t.do !== 'area' && (
        <g opacity=".55" pointerEvents="none">{pin(hover, 'hover', 'var(--g-blue)', coordLabel(hover))}</g>
      )}
      {/* кисть и ластик — круг размера кисти под курсором, а не точка */}
      {t.do === 'area' && hover && !resolved && (
        <circle cx={sx(hover.x)} cy={sy(hover.y)} r={brushPx} pointerEvents="none" data-testid="draw-brush-cursor" data-tool={tool}
          fill={tool === 'erase' ? 'none' : mine} fillOpacity=".18" stroke={tool === 'erase' ? 'var(--ds-ink2)' : mine} strokeWidth={1.6 * pz} strokeDasharray={tool === 'erase' ? `${4 * pz} ${3 * pz}` : undefined} />
      )}
      {/* закрашивание — мазки кистью: полупрозрачные полосы цвета ответа, по краю поля обрезаны */}
      {t.do === 'area' && pts.length > 0 && (
        <g clipPath={`url(#${clipId})`} pointerEvents="none" data-testid="draw-paint" data-coverage={cov ? Math.round(cov.inside * 100) : 0}>
          {paintSegments(pts).map((seg, si) => (seg.length === 1 ? <circle key={si} cx={sx(seg[0].x)} cy={sy(seg[0].y)} r={brushPx} fill={res?.ok ? 'var(--ds-ok)' : mine} fillOpacity=".32" />
            : <polyline key={si} points={seg.map((q) => `${sx(q.x)},${sy(q.y)}`).join(' ')} fill="none" stroke={res?.ok ? 'var(--ds-ok)' : mine} strokeOpacity=".32" strokeWidth={brushPx * 2} strokeLinecap="round" strokeLinejoin="round" />))}
        </g>
      )}
      {!res?.ok && t.do !== 'area' && pts.map((q, j) => pin(q, `p${j}`, mine, coordLabel(q)))}
      {sol && sol.paint && (
        <g clipPath={`url(#${clipId})`} pointerEvents="none" data-testid="draw-solution">
          {sol.paint.map((q, j) => <circle key={j} cx={sx(q.x)} cy={sy(q.y)} r={brushPx} fill="var(--ds-ok)" fillOpacity=".22" />)}
        </g>
      )}
      {solveViewOf().length > 0 && t.do !== 'line' && t.do !== 'shift' && solveViewOf().map(([cx, cy], j) => (
        <circle key={`s${j}`} cx={cx} cy={cy} r={9 * pz} fill="none" stroke="var(--ds-ok)" strokeWidth={3 * pz} data-testid="draw-solution" />
      ))}
    </>
  );

  /* на весь экран: та же числовая плоскость, что у «Разбора графика»; касание — точка (или мазок, сдвиг), щипок, колёсико и
     «Двигать» — плоскость. Вне поля задания касание двигает плоскость, точку не ставит */
  const pad = (lo, hi) => (hi - lo) * 0.02;
  const inField = (q) => q.x >= x0 - pad(x0, x1) && q.x <= x1 + pad(x0, x1) && q.y >= y0 - pad(y0, y1) && q.y <= y1 + pad(y0, y1);
  const clampQ = (q) => ({ x: Math.max(x0, Math.min(x1, q.x)), y: Math.max(y0, Math.min(y1, q.y)) });
  const planeDraw = full && phase === 'task' ? {
    hand: handOn,
    down: (q, e, P) => { if (resolved || !inField(q)) return false; withPlane(P, Infinity, () => downAt(clampQ(q), e)); return true; },
    move: (q, e, P) => withPlane(P, Infinity, () => moveAt(clampQ(q), e)),
    hover: (q) => { if (resolved || t.do === 'shift' || !inField(q)) { setHover(null); return; } const c = clampQ(q); setHover(t.do === 'area' ? c : place(c)); },
    up: () => { const dr = drag.current; drag.current = null; if (dr && dr.tap) { Audio.play('tick'); setPts((prev) => prev.filter((_, j) => j !== dr.k)); } },
    cancel: () => { const dr = drag.current; if (dr && dr.before) setPts(dr.before); if (dr && t.do === 'shift' && dr.v != null) setV(dr.v); drag.current = null; },
    overlay: (P, _v, w) => withPlane(P, w, () => <g data-testid="draw-ink" data-answer={testAnswerOf()} data-ready={String(ready)}>{inkContent(true)}</g>),
  } : null;
  const planeSide = full && phase === 'task' ? (
    <div className="dl-pside">
      <div className="pv-side-t">Шаг {i + 1} из {n}
        <span className="dl-fdots" aria-hidden="true">{d.tasks.map((_, j) => <i key={j} className={j < i || (j === i && resolved) ? 'ok' : j === i ? 'on' : ''} />)}</span>
      </div>
      <div className="pv-step dl-pstep" data-testid="draw-full-task">{rich(t.text)}
        {/* на весь экран — та же таблица, что и в уроке (жалоба 29.11, mx0kt0bu: строки шли сплошной строкой через «·») */}
        {t.do === 'points' && (
          <table className="dl-table dl-table-side" data-testid="draw-full-table">
            <thead><tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{t.at.map((q, j) => <tr key={j}><td>{fmt(q.x)}</td><td>{t.hideY && !resolved ? '?' : fmt(q.y)}</td></tr>)}</tbody>
          </table>
        )}</div>
      {!resolved && <div className="pv-was">{HOW[t.do]} Двумя пальцами или колёсиком — двигать и приближать плоскость.</div>}
      <div className="dl-prow">
        {t.do === 'area' && !resolved && <>
          <button type="button" className="pv-btn wide" aria-pressed={tool === 'brush'} data-testid="draw-brush" onClick={() => { Audio.play('tick'); setTool('brush'); }}><Paintbrush size={15} aria-hidden="true" />Кисть</button>
          <button type="button" className="pv-btn wide" aria-pressed={tool === 'erase'} data-testid="draw-eraser" onClick={() => { Audio.play('tick'); setTool('erase'); }}><Eraser size={15} aria-hidden="true" />Ластик</button>
        </>}
        <button type="button" className="pv-btn wide" aria-pressed={handOn} data-testid="draw-hand" title="Двигать плоскость, а не рисовать" onClick={() => { Audio.play('tick'); setHand(!handOn); setHover(null); }}><Hand size={15} aria-hidden="true" />Двигать</button>
        {t.do !== 'shift' && <button type="button" className="pv-btn wide" data-testid="draw-undo" disabled={resolved || (!pts.length && !(t.do === 'area' && history.current.length))} title="Отменить (Ctrl+Z)" onClick={undoPt}><Undo2 size={15} aria-hidden="true" />Отменить</button>}
      </div>
      {t.do === 'shift' && ctl && (
        <div className="pv-ctl">
          <label htmlFor="dl-pshift"><span>Сдвиг</span><output data-testid="draw-shift">{v === 0 ? 'нет' : `${v > 0 ? 'вправо' : 'влево'} на ${Math.abs(v)}`}</output></label>
          <input id="dl-pshift" type="range" className="pv-range" min={ctl.min} max={ctl.max} step={d.snap[0]} value={v} disabled={resolved} data-testid="draw-slider"
            style={{ '--p': `${((v - ctl.min) / (ctl.max - ctl.min)) * 100}%` }} onChange={(e) => { touch(); setV(clampV(Number(e.target.value))); }} />
        </div>
      )}
      {t.do !== 'shift' && t.do !== 'area' && pts.length > 0 && !resolved && (
        <div className="dl-pts" data-testid="draw-pts" aria-label="Поставленные точки">
          {pts.map((q, j) => <button key={j} type="button" className="dl-pt" data-testid="draw-pt" onClick={() => dropPt(j)} aria-label={`Убрать точку ${coordLabel(q)}`}>({coordLabel(q)})<X size={12} aria-hidden="true" /></button>)}
        </div>
      )}
      {cov && !resolved && <div className="pv-was" data-testid="draw-coverage">Закрашено {Math.round(cov.inside * 100)}%</div>}
      {res && (
        <div className={`pv-fb${res.ok ? ' ok' : ' bad'}`} role="status" data-testid="draw-full-feedback">
          {res.ok ? <><b>Верно.</b> {rich(t.done)}</> : res.shown ? <><b>Вот как надо</b> — решение на плоскости. {rich(t.hint)}</> : <><b>{res.why || 'Не совсем.'}</b> {rich(t.hint)} Попробуйте ещё раз.</>}
        </div>
      )}
      <div className="dl-prow dl-pact">
        <button type="button" className="pv-btn wide" disabled={resolved || (!pts.length && v === 0)} data-testid="draw-full-reset" onClick={reset}><RotateCcw size={15} aria-hidden="true" />Сбросить</button>
        {resolved
          ? <button type="button" className="pv-btn wide primary" data-testid="draw-full-next" onClick={() => { if (i >= n - 1) leaveFull(); next(); }}>{i < n - 1 ? 'Дальше' : 'Готово'}<ArrowRight size={15} aria-hidden="true" /></button>
          : <button type="button" className="pv-btn wide primary" disabled={!ready} data-testid="draw-full-check" onClick={check}><Check size={15} aria-hidden="true" />Проверить</button>}
      </div>
    </div>
  ) : null;

  const body = (
    <div data-unit={d.unitId} className="gl lesson-ui" ref={root} role="dialog" aria-label={`Нарисуй сам: ${d.title}`} data-testid="draw-lesson" data-id={id} data-phase={phase} data-task={i}>
      <style>{GRAPH_CSS}</style>
      <style>{CSS}</style>
      <div className="gl-head">
        {/* шапка как у урока: «✕», полоса прогресса по шагам, молния «верно подряд» и Инфля (learn-special.jsx) */}
        <SpecialHead decor={<SpecialDesk learn={learn} />} closeLabel="Закрыть" closeTestid="draw-close" onClose={() => { Audio.play('paper'); onClose(); }} run={run}
          total={n} answers={run.log.slice(0, n)}
          onBack={phase !== 'done' && !full && (peeking ? viewI > 0 : i > 0) ? peekBack : null} onForward={peeking ? peekForward : null}
          /* разговор с Инфлей о шаге: что построить и как — подсказка, без готовых точек */
          ask={phase === 'done' || !t ? null : () => ({ key: `draw:${id}:${i}${gem ? ':gem' : ''}`, mode: resolved ? 'after' : 'before', context: {
            correct: t.do === 'point' ? Object.values(solveTask(d,t).p || {}).slice(0,2).join('; ') : '',
            kind: 'Нарисуй сам', lesson: d.title, prompt: graphInfo + ' Ваши точки: ' + JSON.stringify(pts.slice(0,3).map(({x,y})=>[x,y])) + ' ' + `${d.intro ? `${d.intro} ` : ''}Шаг ${i + 1} из ${n}: ${t.text}`.replace(/\*\*/g, '').slice(0, 1500),
            explain: `${t.hint || ''} ${t.done || ''}`.replace(/\*\*/g, '').trim().slice(0, 1500),
          } })} >
        </SpecialHead>
      </div>
      {/* вид урока и флажок — под шапкой, уходят с прокруткой, как в обычном уроке */}
        <SpecialLabel kind="Нарисуй сам" title={d.title} gem={gem} gemTestid="draw-gem-tag">
          <ReportFlag reasons={EXPLAIN_REASONS} sub="Что не так в задании? Шаг, его текст и устройство приложатся сами." context={() => ({
            screen: 'draw', lesson: id, unit: d.unitId, kind: 'draw',
            step: (phase === 'done' ? 'итог' : `шаг ${i + 1} из ${n}`) + (gem ? ' (алмаз)' : ''),
            prompt: (phase === 'done' ? d.title : t.text).replace(/\*\*/g, '').slice(0, 1500),
            answer: answer ? JSON.stringify(answer).slice(0, 300) : '',
          })} />
        </SpecialLabel>

      {phase === 'task' && (
        <div className="gl-page">
          <div className="dl-task lesson-surface lesson-enter" key={i} data-testid="draw-task" data-do={t.do}>
            {i === 0 && <p className="dl-lead">{rich(d.intro)}</p>}
            <span className="gl-step">Шаг {i + 1} из {n}</span>
            <div>{rich(t.text)}</div>
            {t.do === 'points' && (
              <table className="dl-table" data-testid="draw-table">
                <thead><tr><th>Вариант</th>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{t.at.map((q, j) => <tr key={j}><td>{j + 1}</td><td>{fmt(q.x)}</td><td>{t.hideY && !resolved ? '?' : fmt(q.y)}</td></tr>)}</tbody>
              </table>
            )}
            {!resolved && <span className="dl-how">{HOW[t.do]}</span>}
            {/* посчитать точку — калькулятором, как в уроке (жалоба 01.12, draw-business: «а где калькулятор, здесь же считать нужно») */}
            {!resolved && /\d{2,}/.test(String(t.text)) && (
              <div style={{ marginTop: 10 }}>
                <button type="button" className="ds-chip" aria-pressed={calc} data-testid="calc-open" onClick={() => { Audio.play('tick'); setCalc((c) => !c); }}>
                  <Calculator size={15} style={{ verticalAlign: -3, marginRight: 4 }} aria-hidden="true" />Калькулятор
                </button>
                <CalcReveal open={calc}><div data-testid="calc-free"><CalcPad /></div></CalcReveal>
              </div>
            )}
            {/* алмаз — одна попытка на шаг (так и сказано на карточке урока); отдельной плашки с правилами и запрета координат нет
                (жалоба 19.11, draw-product: «к чему это пояснение про алмазный урок, а про то, что не пишутся координаты, — бред») */}
          </div>
          <div className="dl-box" data-testid="draw-box" data-full={String(full)} data-zoom={z.toFixed(2)} data-gem={String(!!gem)}>
          <div className="gl-stage">
            <div className="dl-fit" ref={fitArea}>
            <div className="dl-tools">
              <div className="dl-zoom" role="group" aria-label="Масштаб графика" data-testid="draw-zoom">
                <span className="dl-seg">
                <button type="button" className="dl-zbtn" aria-label="Отдалить график" title="Отдалить" data-testid="draw-zoom-out" disabled={!zoomed} onClick={() => zoomBy(1 / 1.6)}><Minus size={15} aria-hidden="true" /></button>
                <span className="dl-zlevel" data-testid="draw-zoom-level" aria-live="polite">×{(Math.round(z * 10) / 10).toFixed(1).replace('.', ',')}</span>
                <button type="button" className="dl-zbtn" aria-label="Приблизить график" title="Приблизить (щипок двумя пальцами, колёсико во весь экран)" data-testid="draw-zoom-in" disabled={z >= ZOOM_MAX - 0.01} onClick={() => zoomBy(1.6)}><Plus size={15} aria-hidden="true" /></button>
                </span>
                {zoomed && <button type="button" className="dl-full-btn" data-testid="draw-zoom-fit" onClick={zoomFit}><Expand size={14} aria-hidden="true" />Вписать</button>}
                {zoomed && <button type="button" className="dl-full-btn" aria-pressed={hand} data-testid="draw-hand" title="Двигать график, а не ставить точки"
                  onClick={() => { Audio.play('tick'); setHand(!hand); setHover(null); }}><Hand size={14} aria-hidden="true" />Двигать</button>}
              </div>
              {t.do === 'area' && !resolved && (
                <div className="dl-zoom" role="group" aria-label="Кисть или ластик" data-testid="draw-tools">
                  <button type="button" className="dl-full-btn" aria-pressed={tool === 'brush'} data-testid="draw-brush" onClick={() => { Audio.play('tick'); setTool('brush'); }}><Paintbrush size={14} aria-hidden="true" />Кисть</button>
                  <button type="button" className="dl-full-btn" aria-pressed={tool === 'erase'} data-testid="draw-eraser" onClick={() => { Audio.play('tick'); setTool('erase'); }}><Eraser size={14} aria-hidden="true" />Ластик</button>
                </div>
              )}
              <button type="button" className="dl-full-btn accent" data-testid="draw-full" onClick={goFull}><Maximize2 size={14} aria-hidden="true" />На весь экран</button>
              {t.do === 'area' && (
                <button type="button" className="dl-full-btn" data-testid="draw-undo" disabled={resolved || (!pts.length && !(t.do === 'area' && history.current.length))} title="Отменить (Ctrl+Z)" onClick={undoPt}><Undo2 size={14} aria-hidden="true" />Отменить</button>
              )}
            </div>
            <div ref={wrap} className={`dl-wrap${zoomed ? ' zoomed' : ''}`} data-testid="draw-wrap">
              <GraphStage g={tour} k={k} grid={d.grid} vb={vbString(vb)} live={t.do === 'shift' && !resolved ? { [t.control]: v } : liveValues}
                alsoShow={!resolved && t.show ? t.show : null} alsoHide={!resolved && t.hide ? t.hide : null} />
              <svg ref={ink} className={`dl-ink${t.do === 'shift' ? ' shift' : ''}${resolved ? ' off' : ''}${hand ? ' hand' : ''}${!resolved && t.do === 'area' && (tool === 'erase' || rightErase) ? ' erasing' : ''}${hover && !resolved && !hand && t.do !== 'area' && t.do !== 'shift' && pts.length < maxPts ? ' placing' : ''}`} viewBox={vbString(vb)} data-testid={full ? 'draw-ink-lesson' : 'draw-ink'}
                data-answer={full ? undefined : testAnswerOf()} data-ready={String(ready)} aria-label="Поле для рисования"
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onPointerLeave={() => setHover(null)}
                onContextMenu={(e) => { if (t.do === 'area') e.preventDefault(); }}>
                {inkContent()}
              </svg>
              {/* сколько области закрашено — пока шаг не решён */}
              {cov && !resolved && <div className="dl-paint-chip" data-testid="draw-coverage" aria-live="polite">Закрашено {Math.round(cov.inside * 100)}%</div>}
            </div>
            </div>
            {t.do === 'shift' && ctl && (
              <label className="dl-shift">
                <span>Сдвиг</span>
                <input type="range" min={ctl.min} max={ctl.max} step={d.snap[0]} value={v} disabled={resolved} data-testid="draw-slider"
                  onChange={(e) => { touch(); setV(clampV(Number(e.target.value))); }} />
                <output data-testid="draw-shift">{v === 0 ? 'нет' : `${v > 0 ? 'вправо' : 'влево'} на ${Math.abs(v)}`}</output>
              </label>
            )}
          </div>
          </div>
          {res && (
            <div ref={fb} className={`dl-fb${res.ok || res.peek ? '' : res.shown ? ' shown' : ' bad'}`} role="status" data-testid={res.peek ? 'draw-peek' : 'draw-feedback'} data-ok={String(!!res.ok)} data-shown={String(!!res.shown)}>
              {res.peek && <><b>Шаг {viewI + 1} из {n} — уже пройден.</b> {rich(t.done)}</>}
              {res.ok && <><b>Верно.</b> {rich(t.done)}</>}
              {!res.ok && !res.shown && <><b>{res.why || 'Не совсем.'}</b><div className="dl-hint"><Lightbulb size={16} aria-hidden="true" /><span>{rich(t.hint)} Попробуйте ещё раз.</span></div></>}
              {res.shown && !res.peek && <><b>{res.why ? `${res.why} ` : ''}Вот как надо:</b> {rich(t.hint)} {rich(t.done)}</>}
            </div>
          )}
        </div>
      )}
      {planeDraw && (
        <React.Suspense fallback={null}>
          <PlaneViewer title={`Нарисуй сам · ${d.title}`} snap={d.snap} from={root.current} onClose={leaveFull} closeLabel="Свернуть график (Esc)" closeTestid="draw-full-exit"
            scene={stageScene(tour, k, { live: t.do === 'shift' && !resolved ? { [t.control]: v } : liveValues, alsoShow: !resolved && t.show ? t.show : null, alsoHide: !resolved && t.hide ? t.hide : null })}
            report={() => ({ screen: 'draw', lesson: id, unit: d.unitId, kind: 'draw', step: `шаг ${i + 1} из ${n}${gem ? ' (алмаз)' : ''}`, prompt: t.text.replace(/\*\*/g, '').slice(0, 1500) })}
            draw={planeDraw} side={planeSide} />
        </React.Suspense>
      )}
      {phase === 'done' && result && (
        <div className="gl-page" data-testid="draw-done">
          <ExtraResult kind="draw" unitId={d.unitId} title={d.title} r={result}>
            <div className="gl-stage" data-testid="draw-done-graph"><GraphStage g={tour} k={n} grid={d.grid} /></div>
          </ExtraResult>
        </div>
      )}
      {sketch && <><style>{SKETCH_CSS}</style><Sketch mode="graph" /></>}
      <div className="ln-foot sp-foot" data-testid="draw-foot">
        <div className="ln-inner">
          {phase === 'done'
            ? <Button wide data-testid="draw-finish" onClick={() => { Audio.play('click'); onClose(); }}>Дальше</Button>
            : peeking ? <>
              <Button variant="secondary" icon={ArrowLeft} disabled={viewI === 0} data-testid="draw-back" onClick={peekBack}>Назад</Button>
              <Button wide icon={ArrowRight} data-testid="draw-return" onClick={() => { Audio.play('paper'); setPeekI(null); }}>Вернуться к шагу {i + 1}</Button>
            </> : <>
              {/* назад — касанием полосы прогресса вверху, как в обычном уроке: вторая кнопка «←» внизу была лишней
                  (жалоба mwwzy7v9, draw-prices: «зачем, если сверху есть, да и в обычном такого нет») */}
              <Button variant="secondary" icon={RotateCcw} disabled={resolved || (!pts.length && v === 0)} data-testid="draw-reset" aria-label="Сбросить" onClick={reset}><span className="sp-squeeze-t">Сбросить</span></Button>
              {resolved
                ? <Button wide icon={i < n - 1 ? ArrowRight : Check} data-testid="draw-next" onClick={next}>{i < n - 1 ? 'Дальше' : 'Готово'}</Button>
                : <Button wide icon={Check} disabled={!ready} data-testid="draw-check" onClick={check}>Проверить</Button>}
            </>}
        </div>
      </div>
    </div>
  );
  return <SpecialShell learn={learn}>{body}</SpecialShell>;
}
