/* УРОК ВО ВЕСЬ ЭКРАН: шаги, задания всех видов, плашка ответа, итоги (Runner). Вынесен из src/learn.jsx отдельным
   ленивым файлом (docs/mechanics.md, «Приветствие и загрузка»): всё, что нужно только уроку, — учебник с формулами
   (KaTeX), графики, мини-игры, лента «Истории» — грузится, когда урок начинается, а не до появления Пути.
   Общие с Путём вещи (раскладка CSS, значки видов урока, плашка гостя) — из src/learn.jsx. */
import { raceOffersOn } from './ds-tokens.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, ArrowLeft, Zap, Music, Check, Calculator, BookOpenText, Delete, RotateCcw, Clock, Scale, Hourglass, Ticket, TrendingUp, CircleCheck, Medal, ArrowLeftRight, Handshake, Coffee, Wallet, Link,
  Utensils, Boxes, Users, Snowflake, ArrowDownToLine, ArrowUpToLine, Flag, Croissant, Landmark, Radio, SkipForward, ChartSpline, Factory, Bike,
} from 'lucide-react';
// огонёк серии на итогах — общий с итогами особых уроков
import { StreakBurst } from './learn-extra-result.jsx';
import { track, trackOnce } from './lib/client.js';
import { Audio, AudioControls } from './MacroSimulator.jsx';
import { Blocks, Inline, ChartSvg, ChartLegend } from './textbook.jsx';
import { CHARTS, chartDefaults } from './textbook/charts.js';
import { afterPathAnswer, dropFromReview } from './textbook/review-sync.js';
import { activeClock, tickClock, actClock } from './learn/active-time.js';
import {
  UNITS, LEVEL_BY_ID, levelUnits, LESSON_BY_ID, KIND_LABEL, SHIFT_CURVES, LESSON_KIND, GAME_KINDS, SELF_CHECK, OPEN_MIN, buildLesson, buildUnitCheck, buildLevelCheck, buildPractice,
  practiceIds, canPractice, check, ready, answerText, unitFor, buildPlacement, placementOpened, placementFailed, retryOf, retryWorth, gameNeed, gameRule, buildFix, buildExamDrill, EXAM_LETTERS,
  buildLevelReview, SECONDS, EXERCISES, instantiate, describeAnswer,
} from './learn/course.js';
import {
  startLesson, recordAttempt, addMistake, resolveMistake, addHinted, clearHinted, finishLesson, passUnit, lessonDone, lessonXp, streak, XP, setPlacement, dayOf, recordSeen, recordBest,
  DIAMOND_ACCURACY, streakBonus, gameXp, syncStreak, streakNow, markFixed, finishLevelReview, levelConfirmed, LEVEL_REVIEW_OK,
  creditedSeconds, LESSON_SECONDS_CAP,
} from './textbook/learn-state.js';
import { runCoins, runKey, earn, settle, indexed, hasClaim, deskOf, themeOf, boostActive, fairRun } from './learn/rewards.js';
import { DeskDecor, CradleStand, CRADLE_CSS, tellAnswer, DESK_QUERY } from './learn-decor.jsx';
import { LessonSkin, SKINS, SKIN_CSS, skinTheme, skinVars, answerSound } from './learn-skins.jsx';
import { pickPhrase, situation, endKind } from './learn/voice.js';
import { lessonOpts, courseCtx } from './learn/program.js';
import { GainsList } from './learn-rewards.jsx';
import { StreakFlame } from './learn-flame.jsx';
import { saveResume, dropResume } from './learn/resume.js';
import { Mascot } from './mascot.jsx';
import { markTerms, termTitle, termText, termFormula, isWorldTerm } from './learn/terms.js';
import { PLAY_CSS, CurveEx, PriceEx, PointEx, TilesEx, TimerBar, GameRound, WalletRound, WordDeck } from './learn-play.jsx';
import { CalcPad, CalcReveal } from './calc-pad.jsx';
import { DataView, PICK_HINT } from './learn-data.jsx';
import { itemText } from './learn/data.js';
import { Feed, FEED_CSS } from './learn-feed.jsx';
import { DiscoverDay, MODEL_CSS, DOMINO_CSS, DominoEx } from './learn-model.jsx';
import { partsOfLesson } from './learn/model.js';
import { callbackFor } from './learn/callbacks.js';
import { symbolsOf } from './textbook/symbols.js';
import { inCrowns, sceneInCrowns } from './learn/money.js';
import { ReportFlag, REPORT_CSS, exerciseContext, flatText } from './learn-report.jsx';
import { loadAccount } from './account.jsx';
import { buyAskPack } from './ask-pack.js';
import { GradeBox, OPEN_CRITERIA, gradedToday } from './grade-box.jsx';
import { OPEN_ALTS, altId } from './learn/open-alts.js';
import { parseBlocks } from './textbook/markdown.js';
import { VoiceButton, appendSpoken } from './voice-input.jsx';
import { DsRoot, Button, IconButton, Card, Heading, AnswerBar, Sheet } from './ds.jsx';
import { ArtStyle, Guilloche, Rosette, ProgressChart, InflaMeter, CoinShower, CountUp, useReducedMotion, useMedia } from './ds-art.jsx';
import { placeOf, unitColor, DIAMOND_COLOR, dsThemeId } from './ds-tokens.js';
import { GRAPH_BY_CHART, openGraph } from './learn/graphs.js';
import { RaceOffer } from './learn-friends.jsx';
import { Sketch, SKETCH_CSS, SKETCH_QUERY } from './learn-sketch.jsx';
import { Antistress, antistressHidden, antistressBlocked } from './learn-antistress.jsx';
import { antistressUnlocked } from './learn/antistress.js';
import { friendsState } from './lib/friends-store.js';
import { raceOffer } from './learn/friends.js';
import { plural } from './lib/plural.js';
import { Zoomable } from './zoom-view.jsx';
import { CSS, GuestSave, nextLevelText, bareTitle } from './learn.jsx';
// «Спросить Инфлю» (src/learn-ask.jsx) — отдельным файлом: грузится на первом «Спросить»
const AskPanel = React.lazy(() => import('./learn-ask.jsx'));
// подключён ли помощник — src/ask-on.js
import { askState } from './ask-on.js';

// ответы для e2e-тестов: только если тест сам включил флаг
const testAnswer = (inst) => {
  if (typeof window === 'undefined' || !window.__INFLATIA_TEST__) return undefined;
  switch (inst.kind) {
    case 'choice': case 'gap': return JSON.stringify(inst.options.find((o) => o.correct).key);
    case 'tf': return JSON.stringify(inst.answer);
    case 'match': return JSON.stringify(Object.fromEntries(inst.left.map((l) => [l.key, l.key])));
    case 'sort': return JSON.stringify(Object.fromEntries(inst.items.map((it) => [it.key, it.bin])));
    case 'exam': return JSON.stringify(inst.form === 'match' ? { form: 'match', map: Object.fromEntries(inst.items.map((it) => [it.key, it.bin])) }
      : inst.form === 'one' ? { form: 'one', key: inst.options.find((o) => o.correct).key } : { form: 'pick', keys: inst.options.filter((o) => o.correct).map((o) => o.key) });
    case 'calc': return JSON.stringify(String(Math.round(inst.answer * 100) / 100).replace('.', ','));
    case 'shift': return JSON.stringify(inst.answer);
    case 'news': return JSON.stringify(inst.expect);
    case 'tiles': return JSON.stringify(inst.solution);
    case 'curve': case 'price': case 'point': return JSON.stringify(inst.answer);
    case 'swipe': case 'rush': case 'wallet': return JSON.stringify('game');
    case 'open': return JSON.stringify('open');
    case 'report': return JSON.stringify(Object.fromEntries(inst.rows.filter((r) => r.fix).map((r) => [r.key, true])));
    case 'domino': return JSON.stringify(inst.chain);
    case 'data': return JSON.stringify(inst.ask === 'choice' ? { ask: 'choice', key: inst.options.find((o) => o.correct).key }
      : inst.ask === 'number' ? { ask: 'number', value: String(Math.round(inst.answer * 100) / 100).replace('.', ',') } : { ask: 'pick', key: inst.answer });
    default: return undefined;
  }
};
const noopCtx = { progress: { problems: {}, read: {} }, go: () => {}, onAnswer: () => {} };
const vibrate = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* нет вибрации */ } };
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };


/* ------------------------------ ГРАФИК И КАРТИНКА ШАГА ------------------------------ */
/* Шаг с движением: anim="px=3" — график сам переходит от исходного положения к новому, держит
   его и возвращается, по кругу; прежняя линия остаётся бледной. Без анимаций — сразу новое. */
const parseAnim = (s) => Object.fromEntries(String(s).split(/[\s,]+/).filter(Boolean).map((kv) => { const [k, x] = kv.split('='); return [k, Number(x)]; }));
const ANIM = { hold: 900, go: 1300, stay: 2600, back: 900 };
const easeIO = (x) => (x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2);
function useAnimValues(type, attrs) {
  const reduced = useReducedMotion();
  const anim = attrs && attrs.anim;
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!anim || reduced) return undefined;
    let raf = 0; let last = 0; const t0 = performance.now();
    const cyc = ANIM.hold + ANIM.go + ANIM.stay + ANIM.back;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now;
      const e = (now - t0) % cyc;
      setK(e < ANIM.hold ? 0 : e < ANIM.hold + ANIM.go ? easeIO((e - ANIM.hold) / ANIM.go)
        : e < cyc - ANIM.back ? 1 : 1 - easeIO((e - cyc + ANIM.back) / ANIM.back));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [anim, reduced]);
  if (!anim) return null;
  const to = parseAnim(anim); const t = reduced ? 1 : k;
  return Object.fromEntries(Object.entries(chartDefaults(type, attrs)).map(([id, x]) => [id, id in to ? x + (to[id] - x) * t : x]));
}
/* картинка карточки: график, а если для него есть «Разбор графика» (src/learn/graphs.js) — под ним
   кнопка «Разобрать график по шагам»: разбор открывается поверх урока, без опыта */
function CardPicture({ c }) {
  if (!c.chart) return c.pic ? <Pic name={c.pic} /> : null;
  const tour = GRAPH_BY_CHART[c.chart];
  return (
    <>
      <MiniChart type={c.chart} attrs={c.attrs} zoom />
      {tour && (
        <div style={{ textAlign: 'center', margin: '-2px 0 10px' }}>
          <button type="button" className="ln-graph-btn" data-testid="graph-open" data-graph={tour.id} onClick={() => { Audio.play('paper'); openGraph(tour.id); }}>
            <ChartSpline size={16} aria-hidden="true" />Разобрать график по шагам
          </button>
        </div>
      )}
    </>
  );
}
/* «Куда сдвинется?»: новое положение кривой — не сразу, а плавным переходом от того, что на экране
   (docs/mechanics.md); перебили новым выбором — едет от того места, где была. «Уменьшить движение» — сразу. */
const TWEEN_MS = 1100;
function useTweened(v, on) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(v);
  const from = useRef(v);
  const key = JSON.stringify(v);
  const lastKey = useRef(key);
  useEffect(() => {
    // без перехода (шаги урока со своим движением) — ничего не держим и лишний раз не перерисовываем
    if (!on || key === lastKey.current) return undefined;
    lastKey.current = key;
    if (reduced) { from.current = v; setShown(v); return undefined; }
    const a = from.current; const t0 = performance.now(); let raf = 0;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / TWEEN_MS); const e = easeIO(k);
      const mid = Object.fromEntries(Object.entries(v).map(([id, x]) => [id, typeof x === 'number' && typeof a[id] === 'number' ? a[id] + (x - a[id]) * e : x]));
      from.current = mid; setShown(mid);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, on, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  return on ? shown : v;
}
function MiniChart({ type, attrs, values = null, tween = false, zoom = false }) {
  const def = CHARTS[type];
  const moving = useAnimValues(type, attrs);
  const target = def ? { ...chartDefaults(type, attrs), ...moving, ...values } : {};
  const v = useTweened(target, tween);
  if (!def) return null;
  // на Пути деньги — в кронах (src/learn/money.js)
  // под графиком — ключ: что значит каждая линия, простыми словами
  const scene = sceneInCrowns(def.build(attrs, v));
  const legend = def.legend ? <ChartLegend items={def.legend(attrs, v)} /> : null;
  // картинка карточки: касание — на весь экран, с приближением (docs/mechanics.md, «Картинки на весь экран»)
  if (zoom) {
    return (
      <Zoomable title={def.title} testid="card-chart-zoom" style={{ maxWidth: 360, margin: '8px auto' }} plane={() => scene}
        model={def.controls ? () => ({ controls: def.controls(attrs), values: Object.fromEntries(Object.entries(target).filter(([k]) => !(def.controls(attrs).find((c) => c.id === k) || {}).button)), build: (vv) => sceneInCrowns(def.build(attrs, vv)), onButton: def.onButton ? (vv) => def.onButton(attrs, vv) : null }) : null}>
        <ChartSvg scene={scene} />{legend}
      </Zoomable>
    );
  }
  return <div style={{ maxWidth: 360, margin: '8px auto' }}><ChartSvg scene={scene} />{legend}</div>;
}
const PICS = {
  clock: Clock, scale: Scale, hourglass: Hourglass, ticket: Ticket, 'trending-up': TrendingUp, 'circle-check': CircleCheck, medal: Medal,
  'arrow-left-right': ArrowLeftRight, handshake: Handshake, coffee: Coffee, wallet: Wallet, link: Link, utensils: Utensils, boxes: Boxes, users: Users, factory: Factory, bike: Bike,
  snowflake: Snowflake, 'arrow-down-to-line': ArrowDownToLine, 'arrow-up-to-line': ArrowUpToLine, croissant: Croissant, landmark: Landmark, radio: Radio, flag: Flag,
};
// картинка шага — значок в медальоне с розеткой, как клеймо на купюре
function Pic({ name }) {
  const Icon = PICS[name];
  if (!Icon) return null;
  return <div style={{ display: 'flex', justifyContent: 'center', margin: '16px 0' }} aria-hidden="true"><Rosette size={132} opacity={0.45}><Icon size={50} color="var(--u-ink)" strokeWidth={1.6} /></Rosette></div>;
}

/* «ОТЧЁТ» — финансовый отчёт стажёра: статьи и суммы ведомостью, с точками до суммы. Касание строки — «здесь ошибка» (сумма
   зачёркнута), ещё раз — отметка снята. После проверки: найденная ошибка — зачёркнута и рядом верная сумма с расчётом;
   пропущенная — пунктирная рамка и верная сумма; отмеченная верная строка — «здесь всё верно» */
export const REPORT_EX_CSS = `
  .ln-rep { margin: 4px 0 2px; border-radius: 18px; background: var(--sk-surface, var(--ds-card)); border: 1px solid var(--sk-edge, var(--ds-rule2));
    box-shadow: 0 14px 30px -24px rgba(30, 20, 8, .5); overflow: hidden; }
  .ln-rep-head { display: flex; align-items: baseline; gap: 10px; padding: 14px 16px 10px; border-bottom: 2px solid var(--ds-ink); }
  .ln-rep-head b { flex: 1; font: 700 16px/1.25 var(--ds-head); }
  .ln-rep-head span { font: 700 10.5px var(--ds-mono, monospace); letter-spacing: .12em; text-transform: uppercase; color: var(--ds-ink3); }
  .ln-rep-rows { display: grid; }
  .ln-rep-row { display: grid; grid-template-columns: auto 1fr auto; align-items: baseline; gap: 6px; width: 100%; min-height: 48px; padding: 12px 16px; border: 0; margin: 0;
    border-bottom: 1px dashed var(--ds-rule2); background: none; color: inherit; text-align: left; cursor: pointer; font: 500 15.5px/1.35 var(--ds-sans);
    transition: background-color .18s, box-shadow .18s; position: relative; }
  .ln-rep-row:last-child { border-bottom: 0; }
  .ln-rep-row:hover:not(:disabled) { background: color-mix(in srgb, var(--ds-ink) 4%, transparent); }
  .ln-rep-row:focus-visible { outline: 2px solid var(--u, var(--ds-ok)); outline-offset: -2px; }
  .ln-rep-row:disabled { cursor: default; }
  .ln-rep-dots { align-self: end; margin-bottom: 5px; border-bottom: 2px dotted color-mix(in srgb, var(--ds-ink) 22%, transparent); min-width: 12px; }
  .ln-rep-val { font: 700 15.5px var(--ds-mono, monospace); white-space: nowrap; position: relative; transition: color .18s; }
  .ln-rep-val::after { content: ''; position: absolute; left: -3px; right: -3px; top: 52%; height: 2px; border-radius: 2px; background: var(--ds-bad);
    transform: scaleX(0); transform-origin: left; transition: transform .22s cubic-bezier(.3, .8, .3, 1); }
  .ln-rep-row.marked .ln-rep-val, .ln-rep-row.hit .ln-rep-val { color: var(--ds-bad); }
  .ln-rep-row.marked .ln-rep-val::after, .ln-rep-row.hit .ln-rep-val::after { transform: none; }
  .ln-rep-row.marked { background: color-mix(in srgb, var(--ds-bad) 7%, transparent); }
  .ln-rep-row.marked::before { content: '✕'; position: absolute; left: 4px; top: 50%; transform: translateY(-50%); font: 700 11px var(--ds-sans); color: var(--ds-bad); animation: ln-rep-pop .25s cubic-bezier(.3, 1.6, .5, 1); }
  @keyframes ln-rep-pop { from { transform: translateY(-50%) scale(0); } }
  .ln-rep-fix { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin-top: 2px; animation: ln-rep-in .3s ease-out both; }
  .ln-rep-fix b { font: 700 15px var(--ds-mono, monospace); color: var(--ds-ok); }
  .ln-rep-fix small { font: 400 13.5px/1.4 var(--ds-sans); color: var(--ds-ink2); }
  @keyframes ln-rep-in { from { opacity: 0; transform: translateY(-3px); } }
  .ln-rep-row.hit { background: color-mix(in srgb, var(--ds-ok) 8%, transparent); }
  .ln-rep-row.miss { background: color-mix(in srgb, var(--ds-bad) 6%, transparent); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ds-bad) 45%, transparent); }
  .ln-rep-row.extra { background: color-mix(in srgb, #C2780B 8%, transparent); }
  .ln-rep-note { grid-column: 1 / -1; font: 600 13px var(--ds-sans); }
  .ln-rep-row.miss .ln-rep-note { color: var(--ds-bad); } .ln-rep-row.extra .ln-rep-note { color: #A0620A; } .ln-rep-row.hit .ln-rep-note { color: var(--ds-ok); }
  .ln-rep-hint { padding: 10px 16px 12px; font: 500 13px/1.4 var(--ds-sans); color: var(--ds-ink3); border-top: 1px solid var(--ds-rule2); }
  @media (prefers-reduced-motion: reduce) { .ln-rep-val::after, .ln-rep-fix, .ln-rep-row.marked::before { transition: none; animation: none; } }
`;
function ReportEx({ inst, resp, setResp, locked, fb }) {
  const [tool,select] = useState('stamp');
  const [notes,write] = useState({});
  const marked = inst.rows.filter(row=>resp?.[row.key]);
  const r = resp || {};
  const n = inst.rows.filter((x) => x.fix).length;
  return (
    <div className="audit-folder">
      <div className="audit-tools">
        <strong>Ревизия　/　{marked.length} из {n}</strong>
        {!fb && [['stamp','Печать'],['pencil','Черновик'],['list','Замечания']].map(([id,label])=>
          <button type="button" key={id} aria-pressed={tool===id} onClick={()=>{select(id);Audio.play('paper');}}>{label}</button>)}
      </div>
      {!fb && tool==='list' && <aside className="audit-slip">
        {marked.length ? marked.map(row=><p key={row.key}>{row.raw} · {row.value} → {notes[row.key] || 'проверить'}</p>) : 'Отметьте спорные строки печатью.'}
      </aside>}
      <div className="ln-rep" data-testid="report-ex">
      <style>{REPORT_EX_CSS}</style>
      <div className="ln-rep-head"><b>{inst.title}</b><span>{fb ? 'проверено' : 'черновик'}</span></div>
      <div className="ln-rep-rows" role="group" aria-label="Строки отчёта: отметьте ошибки">
        {inst.rows.map((row) => {
          const on = !!r[row.key];
          const st = fb ? (row.fix ? (on ? 'hit' : 'miss') : on ? 'extra' : '') : on ? 'marked' : '';
          return (
            <React.Fragment key={row.key}>
            <button type="button" className={`ln-rep-row ${st}`} aria-pressed={on} disabled={locked} data-testid="report-row" data-key={row.key}
              data-state={st || undefined} onClick={() => { Audio.play(on ? 'paper' : 'stamp'); setResp({ ...r, [row.key]: !on }); }}>
              <span className="ln-rep-label"><Inline nodes={row.text} ctx={noopCtx} /></span>
              <span className="ln-rep-dots" aria-hidden="true" />
              <span className="ln-rep-val">{row.value}</span>
              {fb && row.fix && <span className="ln-rep-fix" data-testid="report-fix"><b>{row.fix}</b><small>{row.why}</small></span>}
              {fb && st === 'hit' && <span className="ln-rep-note">Ошибка найдена</span>}
              {fb && st === 'miss' && <span className="ln-rep-note">Здесь ошибка — её пропустили</span>}
              {fb && st === 'extra' && <span className="ln-rep-note">Здесь всё верно</span>}
            </button>
            {!fb && tool==='pencil' && <input className="audit-note" aria-label={'Расчёт: '+row.raw} placeholder="Мой расчёт…" maxLength={80}
              value={notes[row.key] || ''} onChange={e=>write({...notes,[row.key]:e.target.value})}/>}
            </React.Fragment>
          );
        })}
      </div>
      {!fb && <div className="ln-rep-hint">Коснитесь строки с ошибкой — сумма зачеркнётся; ещё раз — отметка снимется. {n === 1 ? 'Ошибка в отчёте одна.' : `Ошибок в отчёте: ${n}.`}</div>}
      </div>
    </div>
  );
}

/* ------------------------------ УПРАЖНЕНИЯ ------------------------------ */
// «___» в тексте вопроса → выбранная плитка
// пропуск «___» в условии: подставляем выбранный вариант узлами (с формулами), а не сырым текстом
const fillBlank = (blocks, word) => {
  const fill = (x) => {
    if (Array.isArray(x)) return x.flatMap((n) => {
      if (n && n.t === 'text' && n.v.includes('___')) {
        const k = n.v.indexOf('___');
        return [{ t: 'text', v: n.v.slice(0, k) }, ...(typeof word === 'string' ? [{ t: 'text', v: word }] : [{ t: 'b', c: word }]), { t: 'text', v: n.v.slice(k + 3) }];
      }
      return [fill(n)];
    });
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]));
    return x;
  };
  return fill(blocks);
};

/* Открытый вопрос можно пропустить: писать ответ — не обязанность, а разбор всё равно откроется.
   Пропуск ошибкой не считается — у открытого вопроса неверного ответа нет. */
function OpenSkip({ onSkip }) {
  return (
    <button type="button" className="ln-skip" data-testid="open-skip" onClick={() => { Audio.play('paper'); onSkip(); }}>
      <SkipForward size={15} aria-hidden="true" /> Пропустить и посмотреть разбор
    </button>
  );
}
/* Калькулятор у выбора с числовыми вариантами: «Выбрать ответ» отмечает БЛИЖАЙШИЙ вариант, если
   он отличается от результата не больше чем на 1% (округление); 6050 не превращается в 6000, хотя
   и они близки. Подходящего варианта нет — так и сказано: ответ не выбирается за ученика. */
function ChoiceCalc({ options, numOf, onPick }) {
  const [miss, setMiss] = useState(null);
  return (
    <>
      <CalcPad useLabel="Выбрать ответ" onUse={(v) => {
        const x = Number(v.replace(',', '.'));
        const near = options.map((o) => ({ o, d: Math.abs(numOf(o) - x) })).sort((a, b) => a.d - b.d)[0];
        if (near && near.d <= 0.01 * Math.max(1, Math.abs(x))) { setMiss(null); onPick(near.o.key); } else setMiss(v);
      }} />
      {miss != null && <div className="ds-sub" style={{ fontSize: 14, textAlign: 'center', marginTop: 6 }} role="status" data-testid="calc-miss">Варианта {miss} среди ответов нет — проверьте расчёт.</div>}
    </>
  );
}
/* Перетаскивание слова в «Соедините» (docs/mechanics.md, «Задания урока»): пальцем или мышью. Сдвиг больше 8 px —
   перетаскивание: копия слова едет за пальцем (слой в корне урока, без касаний), место под пальцем подсвечено;
   отпустили — onDrop({ row }) над строкой, onDrop({ bank: true }) над банком. Без сдвига — обычное нажатие. */
const DRAG_MIN = 8;
function dropTarget(x, y) {
  const el = document.elementFromPoint(x, y);
  const row = el && el.closest('[data-drop-row]');
  if (row) return { row: row.getAttribute('data-drop-row'), el: row };
  const bank = el && el.closest('[data-drop-bank]');
  return bank ? { bank: true, el: bank } : null;
}
function DragWord({ as: Tag = 'button', label, disabled = false, onDrop, className = '', children, ...rest }) {
  const ref = useRef(null);
  const st = useRef(null);
  const [ghost, setGhost] = useState(null);
  const hover = (t) => {
    const prev = st.current && st.current.over;
    if (prev && (!t || prev !== t.el)) prev.classList.remove('drop');
    if (t) t.el.classList.add('drop');
    if (st.current) st.current.over = t ? t.el : null;
  };
  const end = (e, drop) => {
    const s = st.current; st.current = null;
    if (!s) return;
    if (s.raf) cancelAnimationFrame(s.raf);
    if (s.drag) {
      if (s.over) s.over.classList.remove('drop');
      setGhost(null);
      // после перетаскивания браузер может прислать «нажатие» сразу за отпусканием — его глушим, следующее — уже нет
      const kill = (ev) => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener('click', kill, true); };
      window.addEventListener('click', kill, true); setTimeout(() => window.removeEventListener('click', kill, true), 0);
      const t = drop ? dropTarget(e.clientX, e.clientY) : null;
      if (t) onDrop(t.row ? { row: t.row } : { bank: true });
    }
  };
  const handlers = disabled ? {} : {
    onPointerDown: (e) => {
      if (e.button > 0 || !ref.current) return;
      const r = ref.current.getBoundingClientRect();
      st.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, drag: false, over: null };
    },
    onPointerMove: (e) => {
      const s = st.current; if (!s || s.id !== e.pointerId) return;
      if (!s.drag && Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < DRAG_MIN) return;
      if (!s.drag) { s.drag = true; try { ref.current.setPointerCapture(e.pointerId); } catch { /* уже отпущен */ } Audio.play('tick'); }
      e.preventDefault();
      s.x = e.clientX; s.y = e.clientY;
      setGhost({ x: e.clientX - s.dx, y: e.clientY - s.dy, w: s.w });
      hover(dropTarget(e.clientX, e.clientY));
      /* у края урока — прокрутка: нижняя строка на телефоне может быть за экраном; пока палец у края, урок едет */
      const box = ref.current && ref.current.closest('.ln-body');
      if (box && !s.raf) {
        const tick = () => {
          const cur = st.current; if (!cur || !cur.drag) return;
          const r = box.getBoundingClientRect();
          const v = cur.y > r.bottom - 56 ? 10 : cur.y < r.top + 56 ? -10 : 0;
          if (v) { box.scrollTop += v; hover(dropTarget(cur.x, cur.y)); }
          cur.raf = requestAnimationFrame(tick);
        };
        s.raf = requestAnimationFrame(tick);
      }
    },
    onPointerUp: (e) => end(e, true),
    onPointerCancel: (e) => end(e, false),
  };
  const host = ref.current && (ref.current.closest('.ln-overlay') || document.body);
  return (
    <>
      <Tag ref={ref} className={`${className}${ghost ? ' dragging' : ''}`} disabled={Tag === 'button' ? disabled : undefined} {...rest} {...handlers}>{children}</Tag>
      {ghost && host && createPortal(<span className="ds-opt ln-m2-ghost" data-testid="match-ghost" aria-hidden="true" style={{ left: ghost.x, top: ghost.y, minWidth: Math.min(ghost.w, 260) }}>{label}</span>, host)}
    </>
  );
}

function ExerciseView({ inst, resp, setResp, locked, fb, ctx = noopCtx, onSubmit = () => {} }) {
  const pick = (v) => { if (!locked) { Audio.play('tick'); setResp(v); } };
  const optClass = (key, correct) => (!fb ? '' : correct ? 'right' : key === resp && !fb.ok ? 'wrong' : '');
  switch (inst.kind) {
    case 'choice': {
      // варианты — числа: задача на расчёт, и калькулятор нужен так же, как в «Расчёте»
      // «6 050 крон» — одно число: пробелы между разрядами (и неразрывные) не разрывают его
      const numOf = (o) => { const m = String(o.raw).replace('−', '-').replace(/(\d)[ \u00A0\u202F\u2009](?=\d{3}\b)/g, '$1').match(/^-?\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : null; };
      const numeric = inst.options.every((o) => numOf(o) != null);
      /* варианты со счётом внутри («На базе: 1600 против 1800») — тоже задача на расчёт: калькулятор есть, только без
         «Выбрать ответ» — вариант выбирают сами (жалоба ученика 24.11, tr-e2-even: «Где калькулятор?») */
      /* и когда числа — в условии (два и больше многозначных: «шампунь 400 мл за 240 крон…»), и в «Данных», где считают по
         таблице (жалобы 29.11, tr-radio-ask и bz-e1-months: «Где калькулятор?») */
      const promptNums = (flatText(inst.prompt).match(/\d{2,}/g) || []).length >= 2;
      /* числа — в условии эфира (context: «шампунь 400 мл за 240 крон или 250 мл за 160») или в двух и больше вариантах при
         варианте без чисел («Одинаково») — тоже задача на расчёт (жалоба 30.11, tr-radio-ask: «Где калькулятор?») */
      const ctxNums = (String(inst.context || '').match(/\d{2,}/g) || []).length >= 2;
      const optNums = inst.options.filter((o) => /\d{2,}/.test(String(o.raw))).length >= 2;
      const counting = !numeric && (inst._forceCalc || promptNums || ctxNums || optNums
        || (inst.options.every((o) => /\d/.test(String(o.raw))) && inst.options.some((o) => /\d{2,}/.test(String(o.raw)))));
      return (
        <div>
          {!inst._bare && <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>}
          {(numeric || counting) && !locked && (
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
              <button type="button" className="ds-chip" aria-pressed={!!inst._calc} data-testid="calc-open" onClick={() => { Audio.play('tick'); inst._setCalc(!inst._calc); }}>
                <Calculator size={15} style={{ verticalAlign: -3, marginRight: 4 }} aria-hidden="true" />Калькулятор
              </button>
            </div>
          )}
          {numeric && inst._calc && !locked && (
            <div style={{ marginBottom: 12 }}>
              <ChoiceCalc options={inst.options} numOf={numOf} onPick={(key) => { pick(key); inst._setCalc(false); }} />
            </div>
          )}
          {counting && !locked && <CalcReveal open={!!inst._calc}><div style={{ marginBottom: 12 }} data-testid="calc-free"><CalcPad /></div></CalcReveal>}
          {inst.options.map((o) => (
            <button key={o.key} type="button" className={`ds-opt ${optClass(o.key, o.correct)}`} aria-pressed={resp === o.key} data-key={o.key} disabled={locked}
              onClick={() => pick(o.key)}><Inline nodes={o.text} ctx={ctx} /></button>
          ))}
        </div>
      );
    }
    case 'gap': {
      const chosen = inst.options.find((o) => o.key === resp);
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={fillBlank(inst.prompt, chosen ? chosen.text : '_____')} ctx={ctx} /></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
            {inst.options.map((o) => (
              <button key={o.key} type="button" className={`ds-chip ${optClass(o.key, o.correct)}`} aria-pressed={resp === o.key} data-key={o.key} disabled={locked}
                onClick={() => pick(o.key)}><Inline nodes={o.text} ctx={ctx} /></button>
            ))}
          </div>
        </div>
      );
    }
    case 'tf':
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[[true, 'Верно'], [false, 'Неверно']].map(([v, l]) => (
              <button key={l} type="button" className={`ds-opt ${!fb ? '' : v === inst.answer ? 'right' : v === resp ? 'wrong' : ''}`} style={{ textAlign: 'center', fontWeight: 700 }}
                aria-pressed={resp === v} data-key={String(v)} disabled={locked} onClick={() => pick(v)}>{l}</button>
            ))}
          </div>
        </div>
      );
    case 'shift': {
      const curves = SHIFT_CURVES[inst.chart];
      const shown = fb ? inst.answer : resp;
      const ctl = shown ? CHARTS[inst.chart].controls(inst.chartAttrs).find((c) => c.id === curves[shown[0]].control) : null;
      // сдвиг кривой — половина хода ползунка от нуля; у ставки (preview) — до края ползунка, иначе линия не двигается
      const pv = shown && curves[shown[0]].preview ? curves[shown[0]].preview[shown[1]] : null;
      /* to= в задании — линия едет ровно на величину из условия (жалоба 29.11, tr-e2-shift: «доставка с 1500 до 2500», а линия
         уезжала до края ползунка — оси растягивались, подписи налезали); в другую сторону — на ту же величину */
      const toVal = ctl && inst.to != null ? (() => { const d = Math.abs(inst.to - ctl.def); return Math.max(ctl.min, Math.min(ctl.max, ctl.def + (shown[1] === '+' ? d : -d))); })() : null;
      /* у линии с исходным значением (постоянные расходы, ставка — preview) — сдвиг на треть хода ползунка от исходного, а не
         до края: «ниже» ставило 0 крон постоянных, и с графика пропадали точка безубыточности и подписи (жалоба 01.12,
         bz-q2-shift: «нажимаешь — съезжает вниз резко, текст исчезает») */
      const pvVal = ctl && pv ? Math.max(ctl.min, Math.min(ctl.max, ctl.def + (pv === 'max' ? 1 : -1) * Math.max((ctl.max - ctl.min) * 0.3, ctl.step || 0))) : null;
      const values = ctl ? { [ctl.id]: toVal != null ? toVal : pvVal != null ? pvVal : Math.round(ctl.max / 2) * (shown[1] === '+' ? 1 : -1) } : null;
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          <MiniChart type={inst.chart} attrs={inst.chartAttrs} values={values} tween />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {inst.choices.map((c) => (
              <button key={c.key} type="button" className={`ds-opt ${optClass(c.key, c.key === inst.answer)}`} style={{ textAlign: 'center', margin: 0 }}
                aria-pressed={resp === c.key} data-key={c.key} disabled={locked} onClick={() => pick(resp === c.key ? null : c.key)}>
                {c.button}
              </button>
            ))}
          </div>
        </div>
      );
    }
    case 'news': {
      const r = resp || {};
      return (
        <div>
          <div className="tb-news" style={{ marginTop: 0 }}><div className="ems-mono tb-news-mast">ЭКОНОМИЧЕСКІЙ ВѢСТНИКЪ</div><div className="ems-serif tb-news-head">{inst.headline}</div></div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          {inst.vars.map((v) => (
            <div key={v.key} className="ln-news-row">
              <span className="ln-news-label">{v.label}</span>
              <span className="ln-news-btns">
                {[['+', '↑'], ['-', '↓'], ['0', '—']].map(([d, l]) => (
                  <button key={d} type="button" className={`ds-chip ${fb && inst.expect[v.key] === d ? 'right' : ''}`} aria-pressed={r[v.key] === d} data-var={v.key} data-dir={d}
                    aria-label={`${v.label}: ${({ '+': 'вверх', '-': 'вниз', 0: 'не изменится' })[d]}`} disabled={locked}
                    onClick={() => pick({ ...r, [v.key]: d })}>{l}</button>
                ))}
              </span>
            </div>
          ))}
        </div>
      );
    }
    case 'match': {
      /* «Соедините» как «вставьте слово» (docs/mechanics.md, «Задания урока»): строки-определения с пустым местом,
         слова — банком сверху. Подсвечено одно пустое место: нажали слово — оно встало туда, подсветка — к
         следующему пустому. Нажали заполненное место — слово вернулось в банк, место подсвечено. Ответ — как
         раньше: { термин → определение }. */
      const r = resp || {};
      const [sel, setSel] = [inst._sel, inst._setSel];
      const termIn = Object.fromEntries(Object.entries(r).map(([l, rr]) => [rr, l]));
      const empty = inst.right.filter((x) => !(x.key in termIn)).map((x) => x.key);
      const active = sel && empty.includes(sel) ? sel : empty[0] || null;
      const bank = inst.left.filter((l) => !(l.key in r));
      const checked = !!(fb && !fb.empty);
      const place = (l) => { if (!active) return; Audio.play('tick'); setResp({ ...r, [l]: active }); setSel(null); };
      const slot = (x) => {
        Audio.play('tick');
        if (x.key in termIn) { const n = { ...r }; delete n[termIn[x.key]]; setResp(n); }
        setSel(x.key);
      };
      // перетащили слово l (из банка или с места from) — на строку: занятое слово уходит в банк или меняется местами
      const dropWord = (l, from, t) => {
        if (locked) return;
        const n = { ...r };
        if (t.bank) { if (from) { delete n[l]; setResp(n); setSel(from); Audio.play('tick'); } return; }
        if (t.row === from) return;
        const other = termIn[t.row];
        if (other) { if (from) n[other] = from; else delete n[other]; }
        n[l] = t.row;
        Audio.play('tick'); setResp(n); setSel(null);
      };
      const raw = (key) => { const l = inst.left.find((x) => x.key === key); return (l && (l.raw || '')) || ''; };
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          {/* пары на время: по нулю ответ уходит на проверку таким, какой есть */}
          {inst.timer && <TimerBar seconds={inst.timer} running={!locked} onEnd={() => onSubmit(inst._resp.current || {})} />}
          {!checked && <div className="ln-m2-how" data-testid="match-how">Нажмите или перетащите слово на место. Нажмите место со словом — слово вернётся.</div>}
          {(bank.length > 0 || !checked) && <div className="ln-m2-bank" data-testid="match-bank" data-drop-bank="1">
            {bank.map((l) => (
              <DragWord key={l.key} type="button" className="ds-opt ln-m2-word" data-side="left" data-key={l.key} disabled={locked || !active} label={l.raw || <Inline nodes={l.text} ctx={ctx} />}
                onClick={() => place(l.key)} onDrop={(t) => dropWord(l.key, null, t)}>
                <Inline nodes={l.text} ctx={ctx} /></DragWord>
            ))}
            {!bank.length && <span className="ln-m2-bank-done">Все слова на местах — можно проверять.</span>}
          </div>}
          <div className="ln-m2-rows">{inst.right.map((x) => {
            const t = termIn[x.key];
            const verdict = checked ? (t === x.key ? 'ok' : 'bad') : null;
            const fix = verdict === 'bad' ? inst.left.find((l) => l.key === x.key) : null;
            const on = !locked && active === x.key;
            return (
              <button key={x.key} type="button" className={`ln-m2-row${on ? ' on' : ''}`} data-side="right" data-key={x.key} data-drop-row={locked ? undefined : x.key} data-verdict={verdict || undefined}
                aria-label={`${t ? `Слово: ${inst.left.find((l) => l.key === t).raw || ''}` : 'Пустое место'}. ${x.raw || ''}`} disabled={locked} onClick={() => slot(x)}>
                {t ? (
                  <DragWord as="span" className="ln-m2-slot full" data-testid="match-tag" disabled={locked} label={raw(t) || <Inline nodes={inst.left.find((l) => l.key === t).text} ctx={ctx} />}
                    onDrop={(d) => dropWord(t, x.key, d)}>
                    <Inline nodes={inst.left.find((l) => l.key === t).text} ctx={ctx} /></DragWord>
                ) : <span className="ln-m2-slot" data-testid="match-empty">{on ? 'слово сюда' : '…'}</span>}
                <span className="ln-m2-def"><Inline nodes={x.text} ctx={ctx} /></span>
                {verdict ? <span className="ln-m2-mark" aria-hidden="true">{verdict === 'ok' ? '✓' : '✗'}</span> : <span />}
                {fix && <span className="ln-m2-fix" data-testid="match-fix">верно: <Inline nodes={fix.text} ctx={ctx} /></span>}
              </button>
            );
          })}</div>
        </div>
      );
    }
    /* задание в формате экзамена: метка «ЕГЭ · задание N», пронумерованные пункты, ответ — цифрами, как в бланке */
    case 'exam': {
      const tag = `${inst.test}${inst.no ? ` · задание ${inst.no}` : ''}`;
      const sel = inst.form === 'pick' ? (Array.isArray(resp) ? resp : []) : [];
      const toggle = (key) => pick(sel.includes(key) ? sel.filter((k) => k !== key) : [...sel, key]);
      const r = inst.form === 'match' ? (resp || {}) : null;
      // клетки бланка: выбранные номера по возрастанию, у соответствия — цифра под каждой буквой
      const cells = inst.form === 'match' ? inst.items.map((it) => (r[it.key] ? String(inst.bins.indexOf(r[it.key]) + 1) : ''))
        : inst.form === 'one' ? [resp ? String(inst.options.findIndex((o) => o.key === resp) + 1) : '']
          : inst.options.map((o, k) => (sel.includes(o.key) ? String(k + 1) : null)).filter(Boolean);
      const mark = (o) => (!fb ? '' : o.correct ? 'right' : (inst.form === 'one' ? resp === o.key : sel.includes(o.key)) ? 'wrong' : '');
      return (
        <div className="ln-exam" data-form={inst.form}>
          <div className="ln-exam-head"><span className="ln-exam-tag" data-testid="exam-tag">{tag}</span><span className="ds-faint">в формате экзамена</span></div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          {/* задание 9 ЕГЭ: диаграмма или таблица — над выводами */}
          {inst.data && <DataView inst={inst} />}
          {inst.form === 'match' ? (
            <>
              <div className="ln-exam-bins">{inst.bins.map((b, i) => <span key={b}><b>{i + 1}</b>{b}</span>)}</div>
              {inst.items.map((it, k) => (
                <div key={it.key} className={`ln-exam-row ${fb ? (r[it.key] === it.bin ? 'right' : 'wrong') : ''}`}>
                  <span className="ln-exam-no">{EXAM_LETTERS[k]}</span>
                  <span className="ln-exam-text"><Inline nodes={it.text} ctx={ctx} /></span>
                  <span className="ln-exam-digits">{inst.bins.map((b, i) => (
                    <button key={b} type="button" className="ln-exam-digit" aria-label={`${EXAM_LETTERS[k]} — ${i + 1}`} aria-pressed={r[it.key] === b} data-item={it.key} data-bin={b} disabled={locked}
                      onClick={() => pick({ ...r, [it.key]: b })}>{i + 1}</button>
                  ))}</span>
                </div>
              ))}
            </>
          ) : inst.options.map((o, k) => {
            const on = inst.form === 'one' ? resp === o.key : sel.includes(o.key);
            return (
              <button key={o.key} type="button" className={`ds-opt ln-exam-opt ${mark(o)}`} aria-pressed={on} data-pick={o.key} disabled={locked}
                onClick={() => (inst.form === 'one' ? pick(o.key) : toggle(o.key))}>
                <span className="ln-exam-no">{k + 1}</span><span style={{ minWidth: 0 }}><Inline nodes={o.text} ctx={ctx} /></span>
              </button>
            );
          })}
          <div className="ln-exam-form" data-testid="exam-form" aria-label={`Ответ: ${cells.join('') || 'пусто'}`}>
            <span>Ответ:</span>
            {inst.form === 'match'
              ? <span className="ln-exam-grid">{inst.items.map((it, k) => <span key={it.key}><small>{EXAM_LETTERS[k]}</small><b>{cells[k] || ' '}</b></span>)}</span>
              : <span className="ln-exam-grid">{(cells.length ? cells : ['']).map((c, k) => <span key={k}><b>{c || ' '}</b></span>)}</span>}
          </div>
        </div>
      );
    }
    case 'sort': {
      const r = resp || {};
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          {inst.items.map((it) => (
            <div key={it.key} className="ln-sort-item" data-testid="sort-item" style={{ border: `2px solid ${fb ? (r[it.key] === it.bin ? 'var(--ds-ok)' : 'var(--ds-bad)') : 'var(--sk-edge, var(--ds-rule2))'}`, borderRadius: 'var(--sk-radius, 14px)', padding: '9px 11px', margin: '9px 0', background: 'var(--sk-surface, var(--ds-card))' }}>
              <div style={{ fontSize: 14.5, marginBottom: 4 }}><Inline nodes={it.text} ctx={ctx} /></div>
              <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                {inst.bins.map((b) => (
                  <button key={b} type="button" className="ds-chip" style={{ fontSize: 13, padding: '6px 10px' }} aria-pressed={r[it.key] === b} data-item={it.key} data-bin={b} disabled={locked}
                    onClick={() => pick({ ...r, [it.key]: b })}>{b}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }
    /* «Данные» (src/learn-data.jsx): таблица или диаграмма; ответ — касанием элемента, числом (поле и калькулятор, как в
       расчёте) или выбором вывода (как в выборе) — те же поля, что у этих видов, без второго условия */
    case 'data': {
      const nested = inst.ask === 'number' ? { ...inst, kind: 'calc', _bare: true } : inst.ask === 'choice' ? { ...inst, kind: 'choice', _bare: true, _forceCalc: true } : null;
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          <DataView inst={inst} resp={inst.ask === 'pick' ? resp : null} locked={locked} fb={fb} onPick={(k) => { if (!locked) { Audio.play('tick'); setResp(k); } }} />
          {inst.ask === 'pick' && !locked && <div className="ds-sub dv-hint" data-testid="data-hint">{PICK_HINT[inst.view]}</div>}
          {/* выбрать строку или столбец по расчёту («в каком месяце прибыль больше») — калькулятор рядом, считать самому */}
          {inst.ask === 'pick' && !locked && (
            <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0' }}>
              <button type="button" className="ds-chip" aria-pressed={!!inst._calc} data-testid="calc-open" onClick={() => { Audio.play('tick'); inst._setCalc(!inst._calc); }}>
                <Calculator size={15} style={{ verticalAlign: -3, marginRight: 4 }} aria-hidden="true" />Калькулятор
              </button>
            </div>
          )}
          {inst.ask === 'pick' && inst._calc && !locked && <div style={{ marginBottom: 12 }} data-testid="calc-free"><CalcPad /></div>}
          {nested && <ExerciseView inst={nested} resp={resp} setResp={setResp} locked={locked} fb={fb} ctx={ctx} onSubmit={onSubmit} />}
        </div>
      );
    }
    case 'calc': {
      const val = resp || '';
      const press = (k) => { if (locked) return; Audio.play('tick'); if (k === 'del') setResp(val.slice(0, -1)); else if (val.length < 10) setResp(val + k); };
      return (
        <div>
          {!inst._bare && <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>}
          {/* поле ответа и «Ответ / Калькулятор» — одной строкой: на телефоне задача и клавиши помещаются на экран */}
          <div className="ln-calc-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input value={val} onChange={(e) => !locked && setResp(e.target.value.replace(/[^0-9.,\-−/]/g, '').slice(0, 10))} inputMode="none" aria-label="Ответ числом"
                className="ds-field ds-num" style={{ width: 132, fontSize: 22, textAlign: 'center', padding: '6px 8px' }} />
              {inst.unit && <span style={{ fontSize: 15, color: 'var(--ds-ink2)' }} data-testid="calc-unit">{unitFor(inst, val)}</span>}
            </span>
            {!locked && (
              <span style={{ display: 'inline-flex', gap: 4 }} role="group" aria-label="Способ ввода">
                <button type="button" className="ds-chip" style={{ margin: 0 }} aria-pressed={!inst._calc} onClick={() => inst._setCalc(false)}>Ответ</button>
                <button type="button" className="ds-chip" style={{ margin: 0 }} aria-pressed={!!inst._calc} data-testid="calc-open" onClick={() => { Audio.play('tick'); inst._setCalc(true); }}>
                  <Calculator size={15} style={{ verticalAlign: -3, marginRight: 4 }} aria-hidden="true" />Калькулятор
                </button>
              </span>
            )}
          </div>
          {inst._calc && !locked ? <CalcPad onUse={(v) => { setResp(v.slice(0, 10)); inst._setCalc(false); }} /> : (
            <div className="ln-numpad" role="group" aria-label="Цифровая клавиатура">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map((k) => <button key={k} type="button" className="ds-key" disabled={locked} onClick={() => press(k)}>{k}</button>)}
              <button type="button" className="ds-key" aria-label="Стереть" disabled={locked} onClick={() => press('del')}><Delete size={20} /></button>
              {/* «минус» — только там, где ответ бывает меньше нуля (убыток, падение); у выручки или цены он сбивал с толку
                  (жалоба 29.11, bz-q1-rev: «что-то не по теме калькулятор») */}
              {(inst.answer < 0 || inst.signed) && (
                <button type="button" className="ds-key" style={{ gridColumn: 'span 3', fontSize: 15 }} disabled={locked} onClick={() => press(val.startsWith('-') ? '' : '-')}
                  aria-label="Минус">{val.startsWith('-') ? 'минус уже есть' : '− минус'}</button>
              )}
            </div>
          )}
        </div>
      );
    }
    // «Отчёт»: строки финансового отчёта — касание отмечает ошибку, ещё раз — снимает (пункт владельца 30.11, п. 1)
    case 'report':
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          <ReportEx key={inst.uid} inst={inst} resp={resp} setResp={(v) => !locked && setResp(v)} locked={locked} fb={fb} />
        </div>
      );
    // открытый вопрос: свой ответ словами, потом — разбор (неверного ответа нет)
    case 'open': {
      const val = resp || '';
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          <div style={{ position: 'relative' }}>
            <textarea className="ds-field" data-testid="open-answer" value={val} disabled={locked} rows={5} maxLength={600}
              onChange={(e) => setResp(e.target.value)} aria-label="Ваш ответ" placeholder="Своими словами — пара предложений. Можно сказать голосом."
              style={{ width: '100%', fontSize: 16, lineHeight: 1.45, resize: 'vertical', minHeight: 120, paddingRight: 50 }} />
            {/* сказать, а не печатать (src/voice-input.jsx) */}
            {!locked && <span style={{ position: 'absolute', right: 8, bottom: 10 }}><VoiceButton testid="open-voice" onText={(t) => setResp(appendSpoken(val, t).slice(0, 600))} /></span>}
          </div>
          {!locked && val.trim().length < OPEN_MIN && <div className="ds-sub" style={{ fontSize: 13, marginTop: 4 }}>Ещё пару слов — и можно отвечать.</div>}
        </div>
      );
    }
    case 'tiles': case 'curve': case 'price': case 'point': {
      const View = { tiles: TilesEx, curve: CurveEx, price: PriceEx, point: PointEx }[inst.kind];
      return (
        <div>
          <div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>
          <View inst={inst} resp={resp} setResp={(v) => !locked && setResp(v)} locked={locked} fb={fb} />
        </div>
      );
    }
    case 'domino':
      // цепочка собрана — задание уходит на проверку само
      return <DominoEx inst={inst} resp={resp} setResp={(v) => !locked && setResp(v)} locked={locked} fb={fb} onSubmit={onSubmit}
        prompt={<div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>} />;
    case 'wallet':
      return (
        <div>
          <div className="ds-h2" style={{ marginBottom: 6 }}>{inst.title}</div>
          <WalletRound inst={inst} locked={locked} result={resp} best={inst._best || 0} intro={<div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>}
            onDone={(r) => { setResp(r); onSubmit(r); }} />
        </div>
      );
    case 'swipe': case 'rush': {
      return (
        <div>
          <div className="ds-h2" style={{ marginBottom: 6 }}>{inst.title}</div>
          {/* игра сама решает, когда она окончена, — и сразу уходит на проверку */}
          <GameRound inst={inst} locked={locked} result={resp} best={inst._best || 0} intro={<div className="ln-prompt ds-text tb-body"><Blocks blocks={inst.prompt} ctx={ctx} /></div>}
            onDone={(r) => { setResp(r); onSubmit(r); }} />
        </div>
      );
    }
    default: return null;
  }
}
// подпись повтора: что вернулось вместо задачи с ошибкой
const RETRY_TEXT = {
  numbers: 'Похожая задача с новыми числами — решите её сами.',
  sibling: 'Похожий вопрос на ту же тему.',
  same: 'Эта задача уже была — попробуем ещё раз.',
};
// итог урока с игрой: засчитана — с цифрами; нет — сколько не хватило и что это значит
const gameResultText = (result) => {
  const g = result.game;
  if (!g) return result.accuracy >= 100 ? 'Игра засчитана.' : 'Урок пройден, игра — без зачёта.';
  const wrong = g.answered - g.right;
  if (g.kind === 'wallet') {
    if (g.ok) return `Игра засчитана: лучший выбор в ${g.right} ${plural(g.right, 'году', 'годах', 'годах')} из ${g.answered}.`;
    return `Урок пройден, игра — без зачёта: лучший выбор в ${g.right} ${plural(g.right, 'году', 'годах', 'годах')} из ${g.answered}, а нужно ${gameRule('wallet')}. Засчитанная игра даёт урок без помарок и алмаз.`;
  }
  if (g.ok) return `Игра засчитана: верных ${g.right}, ошибок ${wrong}.`;
  return `Урок пройден, игра — без зачёта: не хватило ${gameNeed(g.kind, g.right, g.answered)} (верных ${g.right}, ошибок ${wrong}). Нужно, чтобы ${gameRule(g.kind)}. Засчитанная игра даёт урок без помарок и алмаз.`;
};
// итог мини-игры для плашки
const gameLine = (inst, r) => {
  if (!r) return '';
  if (inst.kind === 'wallet') return `Лучший выбор в ${r.right} ${plural(r.right, 'году', 'годах', 'годах')} из ${r.answered} · через ${r.answered} лет — ${r.cups} ${plural(r.cups, 'чашка', 'чашки', 'чашек')}${r.record ? ' — новый рекорд!' : ''}`;
  return `Верно ${r.right} из ${r.answered} · ${r.score} очков${r.record ? ' — новый рекорд!' : ''}`;
};

// день, когда после урока последний раз предлагали забег с другом (не чаще раза в день)
const RACE_OFFER_KEY = 'ems-race-offer';
/* ------------------------------ УРОК ------------------------------
   mode: lesson — урок пути (diamond — на алмазном уровне); check — проверка юнита (ошибки не
   возвращаются, сдана при ≤ 1 ошибке); practice — повторение ошибок.
   Урок начат только с первого ответа: открыть и закрыть его — не считается нигде. Выход
   после первого ответа — с подтверждением; урок сохраняется и продолжается с того же места
   в течение суток (resume). */
// урок собирается под ученика: уровень сложности, ошибки, подсказки и слабые темы (src/learn/program.js)
/* ПРИМЕРКА ТЕМЫ (пункт владельца 28.11, п. 11: «примерка темы урока выглядит ужасно и применяет не настоящую тему»):
   «Примерить» в лавке открывает настоящий урок в выбранной теме — тот же экран, те же кнопки, звуки и отклик на ответ, —
   из четырёх заданий разного вида: выбор ответа, расчёт с цифровой клавиатурой, точка на графике и сортировка. Раньше
   примерка была отдельным макетом с одним вопросом и показывала тему не так, как урок. Примерка ничего не записывает:
   ни прогресса, ни ошибок, ни монет (src/learn.jsx отдаёт ей пустой update), а в конце — короткий итог без наград. */
export const TRY_IDS = ['sc-e1-best', 'sc-e1-uni', 'lm-e2-point', 'sc-e1-sort'];
/* письменное задание урока Инфля сегодня уже проверила — на Пути вместо него другое, на ту же тему (пункт владельца 29.11,
   вечер; src/learn/open-alts.js). Проверены оба — остаётся исходное: проверки не будет, ученик сверится с разбором сам */
function swapOpen(inst) {
  if (!inst || inst.kind !== 'open' || !gradedToday(inst.id)) return inst;
  const alt = OPEN_ALTS[inst.id];
  if (!alt || gradedToday(altId(inst.id))) return inst;
  return { ...inst, id: altId(inst.id), alt: inst.id, uid: `${inst.uid}~b`, context: null, prompt: parseBlocks(alt.prompt), explain: parseBlocks(alt.explain) };
}
function newPlan(run, learn) {
  const p = basePlan(run, learn);
  return { ...p, items: p.items.map(swapOpen) };
}
function basePlan(run, learn) {
  // только в тестах (window.__INFLATIA_TEST__, событие inflatia:test-run в src/learn.jsx): урок из названных заданий
  if (run.only && typeof window !== 'undefined' && window.__INFLATIA_TEST__) return { items: run.only.filter((id) => EXERCISES[id]).map((id) => instantiate(EXERCISES[id], Math.random)), cards: {} };
  // примерка темы из лавки: короткий настоящий урок из заданий разного вида (TRY_IDS)
  if (run.mode === 'try') return { items: TRY_IDS.filter((id) => EXERCISES[id]).map((id) => instantiate(EXERCISES[id], Math.random)), cards: {} };
  // урок уже пройден — расчёты в нём с новыми числами
  if (run.mode === 'lesson') { const p = buildLesson(run.lessonId, Math.random, { ...lessonOpts(learn), diamond: !!run.diamond, replay: !!((learn.lessons || {})[run.lessonId] || {}).runs }); return { items: p.items, cards: p.cards, seconds: p.seconds, diamond: !!run.diamond }; }
  // проверка юнита или тест уровня (levelId): сдан — юнит или все юниты уровня сданы
  if (run.mode === 'check') { const p = run.levelId ? buildLevelCheck(run.levelId, Math.random, { seen: learn.seen || {} }) : buildUnitCheck(run.unitId, Math.random, { seen: learn.seen || {} }); return { items: p.items, cards: {}, passMistakes: p.passMistakes }; }
  if (run.mode === 'placement') return { items: buildPlacement().items, cards: {} };
  // «Большое повторение» уровня: этот уровень и прошлые (docs/mechanics.md, «Большое повторение: в конце каждого уровня»)
  if (run.mode === 'level') { const p = buildLevelReview(run.levelId, learn); return { items: p.items, cards: {}, seconds: p.seconds }; }
  // «Работа над ошибками» юнита — его нерешённые ошибки (src/learn/course.js, buildFix)
  if (run.mode === 'fix') return { items: buildFix(learn, run.unitId).items, cards: {} };
  // ЕГЭ и ОГЭ, часть 1: задания экзамена из пройденных уроков (src/learn-exam.jsx, src/learn/course.js — buildExamDrill)
  if (run.mode === 'exam') return { items: buildExamDrill(learn, Math.random, { test: run.test || null }).items, cards: {} };
  return { items: buildPractice(practiceIds(learn)).items, cards: {} };
}
function Runner({ run, learn, update, onClose, onOpenBook, hidden, guest = false, backRef = { current: null } }) {
  const rs = run.resume || null;
  const [plan] = useState(() => (rs ? rs.plan : newPlan(run, learn)));
  const lesson = run.lessonId ? LESSON_BY_ID[run.lessonId] : null;
  // ПК с мышью: на полях урока можно писать черновик (learn-sketch.jsx)
  const sketch = useMedia(SKETCH_QUERY);
  // там же — антистресс, с середины первого юнита; решается при входе в урок (learn-antistress.jsx)
  const [antistress] = useState(() => antistressUnlocked(learn) && !antistressHidden() && !antistressBlocked());
  // пройден ли урок раньше — на момент начала (после финиша он уже в прогрессе); был ли уже алмаз
  const [replay] = useState(() => run.mode === 'lesson' && lessonDone(learn, run.lessonId));
  const diamond = !!plan.diamond;
  // украшение урока из лавки (learn-decor.jsx); гость лавки не видел
  // украшение урока — только на ПК и планшете: на телефоне оно отнимало высоту и закрывало угол (пункт владельца 08.11)
  const roomy = useMedia(DESK_QUERY);
  const desk = guest || !roomy ? null : deskOf(learn);
  // тема урока из лавки (learn-skins.jsx): фон, кнопки и отклик на ответ; тёмная тема — тёмная палитра
  const skin = guest ? null : SKINS[themeOf(learn)] || null;
  const [gem] = useState(() => !!(run.lessonId && learn.lessons[run.lessonId] && learn.lessons[run.lessonId].diamond));
  const [queue, setQueue] = useState(() => (rs ? rs.queue : plan.items));
  const [pos, setPos] = useState(rs ? rs.pos : 0);
  const cardsSeen = useRef(new Set(rs ? rs.cardsSeen : []));
  // голос Инфли: какие фразы уже звучали в этом уроке и сколько ошибок подряд
  const said = useRef(new Set());
  const wrongRun = useRef(0);
  const cardFor = (item) => (item && plan.cards && plan.cards[item.uid] && !cardsSeen.current.has(item.uid) ? plan.cards[item.uid] : null);
  const [stage, setStage] = useState(() => (cardFor((rs ? rs.queue : plan.items)[rs ? rs.pos : 0]) ? 'card' : 'work'));
  // карточки перед упражнением идут подряд: шаг, слово, пункт итогов
  const [cardIdx, setCardIdx] = useState(rs?.cardIdx ?? 0);
  const respRef = useRef(null);
  const [resp, setResp] = useState(rs?.lastAnswer ?? null);
  const [fb, setFb] = useState(rs?.lastFeedback ?? null);
  const [sel, setSel] = useState(null);
  // калькулятор расчётного упражнения открыт; на следующем упражнении — снова клавиатура ответа
  const [calcOpen, setCalcOpen] = useState(false);
  const [how, setHow] = useState(false);
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState(null);
  const [raceDone, setRaceDone] = useState(false);
  const [term, setTerm] = useState(null);
  /* «Назад» на одну карточку: предыдущий экран урока — шаг или отвеченное задание с разбором — можно
     открыть ещё раз и вернуться. Только на один шаг: дальше в прошлое урок не листается (запрос ученика).
     Текущий экран при этом не закрывается, а прячется — ответ и игра не теряются */
  const [prevShot, setPrevShot] = useState(null);
  const [peek, setPeek] = useState(false);
  const headRef = useRef(null);
  // полоса украшения урока (гирлянда, мобиле) — под шапкой; слой «Предыдущая карточка» начинается ниже неё
  const deskRef = useRef(null);
  const [anim, setAnim] = useState({ k: 0, kind: null });
  /* Встряска после неверного ответа — перезапуском CSS-анимации на том же узле: обёртка
     упражнения после ответа не пересоздаётся, и раунд мини-игры не теряет свой счёт. */
  const shakeRef = useRef(null);
  useEffect(() => {
    const el = shakeRef.current;
    if (!el || anim.kind !== 'shake') return;
    el.classList.remove('ds-shake'); void el.offsetWidth; el.classList.add('ds-shake');
  }, [anim]);
  useEffect(() => { if (shakeRef.current) shakeRef.current.classList.remove('ds-shake'); }, [pos]);
  /* серия верных подряд не обнуляется между уроками: урок начинается с сегодняшней серии дня (daily.rc в
     learn-state) — и только с неё. Своей серии у сохранённого урока нет: иначе ошибся, открыл начатый
     урок — и серия снова тут (жалоба). Каждое изменение огонька сразу пишется в rc (syncStreak). */
  const [run3, setRun3Raw] = useState(() => streakNow(learn));
  const setRun3 = (next) => { setRun3Raw(next); update((s) => syncStreak(s, next)); };
  /* серия поменялась на другом устройстве (тот же урок открыт и на телефоне: там ошибка) — молния урока берёт общее
     число из синхронизации, а не перезаписывает его своим следующим ответом (пункт владельца от 8 ноября 2026).
     Свои ответы меняют молнию и run вместе, в одном обновлении, — тут они совпадают и ничего не происходит */
  const sharedRun = learn.run && learn.run.at ? learn.run.n : null;
  useEffect(() => { if (sharedRun != null) setRun3Raw((n) => (n === sharedRun ? n : sharedRun)); }, [sharedRun]);
  // линия графика прогресса: первые попытки по порядку; pulse — короткая вспышка на верном ответе серии
  const [log, setLog] = useState(rs ? rs.log || [] : []);
  /* «Слушай» и «История» — лента: прошлые сообщения и отвеченные вопросы остаются в ней
     (и сохраняются вместе с прерванным уроком) */
  const feed = !!lesson && (lesson.kind === 'story' || lesson.kind === 'listen');
  const [history, setHistory] = useState(rs ? rs.history || [] : []);
  const [pulse, setPulse] = useState(0);
  /* время урока — только активное: вкладка видна и ученик недавно что-то делал (src/learn/active-time.js);
     itemStart — отметка этих часов на начале задания */
  const clock = useRef(activeClock(Date.now(), rs ? rs.elapsed || 0 : 0));
  const visibleNow = () => typeof document === 'undefined' || !document.hidden;
  const activeNow = () => { clock.current = tickClock(clock.current, Date.now(), visibleNow()); return clock.current.ms; };
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const act = () => { clock.current = actClock(clock.current, Date.now(), visibleNow()); };
    const vis = () => { clock.current = tickClock(clock.current, Date.now(), visibleNow()); };
    const id = setInterval(vis, 1000);
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];
    evs.forEach((e) => window.addEventListener(e, act, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); evs.forEach((e) => window.removeEventListener(e, act, { capture: true })); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const acc = useRef({
    first: rs ? rs.first : {}, hinted: rs ? rs.hinted : {}, solved: new Set(rs ? rs.solved : []),
    itemStart: clock.current.ms, retries: rs ? rs.retries : 0, bonus: rs ? rs.bonus || 0 : 0,
    // «Работа над ошибками»: решённые ошибки снимаются, когда урок пройден целиком (docs/mechanics.md)
    fixed: new Set(rs?.fixed || []), game: rs?.game,
  });
  /* сохранённый незаконченный урок: обычный — по уроку, «Работа над ошибками» — по юниту, «Повторить ошибки» — одно место
     на всё (пункт владельца 24.11, п. 4: «работу над ошибками нельзя продолжить»: вышли — начиналось заново) */
  const resumeKey = run.mode === 'fix' ? `fix:${run.unitId}` : run.mode === 'practice' ? 'practice' : run.lessonId;
  const [started, setStarted] = useState(rs ? rs.started !== false : false);
  /* урок — слой поверх страницы: пока он открыт, страница под ним не прокручивается и не
     показывает свой ползунок (на ПК он висел сбоку урока, даже когда прокручивать нечего) */
  useEffect(() => {
    if (hidden || typeof document === 'undefined') return undefined;
    const els = [document.documentElement, document.body]; const was = els.map((el) => el.style.overflow);
    els.forEach((el) => { el.style.overflow = 'hidden'; });
    return () => { els.forEach((el, k) => { el.style.overflow = was[k]; }); };
  }, [hidden]);
  const retryable = run.mode === 'lesson' || run.mode === 'practice' || run.mode === 'fix';
  /* дождь монет на итогах — один раз (жалоба ученика 24.11, tr-l1: «можно жать на подробности урока, потом возвращаться — и
     каждый раз анимация с монетами»): пока открыт учебник, урок скрыт, и после возврата CSS-анимация шла заново */
  const coinsAt = useRef(0);
  if (stage === 'done' && result && !coinsAt.current) coinsAt.current = Date.now();
  const coinsLive = !!coinsAt.current && !hidden && Date.now() - coinsAt.current < 3500;
  const total = plan.items.length;
  const cur = queue[pos];
  const orig = cur ? (cur.orig || cur.uid) : null;
  /* «Спросить Инфлю» (src/learn-ask.jsx; пункт владельца 29.11): в уроке, практике и работе над ошибками — не в проверке,
     тесте уровня, большом повторении и вступительном тесте; не в мини-играх и «Как бы вы поступили?». Вопрос до ответа —
     как подсказка (acc.hinted): задание засчитается «с подсказкой» и вернётся в повторение; после ответа — без штрафа */
  const [ask, setAsk] = useState(false);
  const [askOk, setAskOk] = useState(false);
  // почему помощника нет: off — не подключён на сервере, down — нет связи, noauth — нет аккаунта
  const [askWhy, setAskWhy] = useState(null);
  const [inflaSay, setInflaSay] = useState('');
  const checkAsk = (fresh = false) => askState({ fresh }).then((st) => {
    setAskOk(st.on); setAskWhy(st.on ? null : st.why);
    // подключён — код разговора загружаем заранее: первое касание Инфли открывает его без задержки
    if (st.on) import('./learn-ask.jsx').catch(() => {});
    return st;
  });
  useEffect(() => {
    // только с аккаунтом: вошли одним ключом сайта — сервер всё равно не ответит (401)
    if (guest || !loadAccount()) return undefined;
    let live = true;
    askState().then((st) => { if (!live) return; setAskOk(st.on); setAskWhy(st.on ? null : st.why); if (st.on) import('./learn-ask.jsx').catch(() => {}); });
    return () => { live = false; };
  }, [guest]);
  useEffect(() => { if (!inflaSay) return undefined; const id = setTimeout(() => setInflaSay(''), 3600); return () => clearTimeout(id); }, [inflaSay]);
  /* о чём разговор (пункт владельца 29.11, вечер: «нейросеть работает только в самых обычных уроках — ни в „Словах“, ни в
     „Истории“, ни в мини-игре»): на карточке шага, слова, истории, эфира или итога — о ней (режим book, без штрафа «с
     подсказкой»); на задании — о задании (до ответа — подсказка, после — разбор); в мини-игре — после её конца, о результате.
     Раньше разговор открывался только на задании обычного урока: на карточке и в ленте «Истории» касание Инфли ничего не
     открывало (панель рисовалась внутри экрана задания) */
  const cardList = stage === 'card' && cur ? cardFor(cur) : null;
  const cardNow = cardList ? cardList[Math.min(cardIdx, cardList.length - 1)] : null;
  const gameOver = !!fb && !fb.empty;
  const askTarget = cardNow ? 'card' : cur && (!GAME_KINDS.includes(cur.kind) || gameOver) ? 'ex' : null;
  const askable = askOk && !guest && ['lesson', 'practice', 'fix', 'exam', 'try'].includes(run.mode) && !!askTarget;
  /* разговор — один на весь урок (жалоба 01.12, bz-i2: «она не видит контекст, не помнит, что я писал до этого»); о чём
     он сейчас — название карточки или начало условия задания (src/learn-ask.jsx, topic) */
  const [gradePhase, setGradePhase] = useState('');
  useEffect(() => { setGradePhase(''); }, [cur && cur.uid]);
  const askThread = useRef(`run:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 7)}`);
  const askTopic = (c, it) => {
    if (c) return String(c.title || flatText(c.text) || 'Карточка').replace(/\s+/g, ' ').slice(0, 70);
    const p = it ? flatText(it.prompt || it.text || it.q || '') : '';
    return p ? `задание: ${p.replace(/\s+/g, ' ').slice(0, 60)}${p.length > 60 ? '…' : ''}` : 'задание';
  };
  // новое задание или следующая карточка — разговор о прежнем закрывается
  useEffect(() => { setAsk(false); }, [cur && cur.uid, stage, cardIdx]);
  const asked = (m) => { if (m === 'before' && orig) acc.current.hinted[orig] = true; };
  const inflaRef = useRef(null);
  // ни разу не спрашивали — Инфля один раз «зовёт» кольцом в начале урока (ems-ask-seen)
  const [askSeen, setAskSeen] = useState(() => { try { return !!localStorage.getItem('ems-ask-seen'); } catch { return true; } });
  const openAsk = () => {
    Audio.play('tick'); setAsk(true);
    if (!askSeen) { setAskSeen(true); try { localStorage.setItem('ems-ask-seen', String(Date.now())); } catch { /* приватный режим */ } }
  };
  // после ошибки Инфля в шапке дважды «зовёт» кольцом: её можно спросить, почему так
  // вступительный тест — в цвете юнита, который сейчас проверяется; алмазный уровень — в своём
  const color = diamond ? DIAMOND_COLOR : unitColor(lesson ? lesson.unitId : run.unitId || (cur && cur.placeUnit) || 'scarcity');

  // «Убрать из повторения» после ошибки в трудной задаче: из ошибок Пути и из повторения учебника,
  // повтор в конце урока тоже снимается
  const [dropped, setDropped] = useState(false);
  useEffect(() => { setDropped(false); }, [pos]);
  const dropHard = () => {
    if (!cur) return;
    Audio.play('paper');
    update((p) => dropFromReview(p, cur.of || cur.id), { whole: true });
    setQueue((q) => q.filter((x, i) => i <= pos || (x.orig || x.uid) !== orig));
    acc.current.solved.add(orig);
    setDropped(true);
  };
  const doCheck = (given) => {
    const answer = given !== undefined ? given : resp;
    if (!cur || fb || (given === undefined && !ready(cur, answer))) return;
    const r = check(cur, answer);
    if (r.empty) { setFb({ ok: false, why: null, empty: true }); return; }
    const a = acc.current;
    // ошибка поставила повтор в конец урока — подпись под ответом говорит, вернётся ли задача
    let requeued = false;
    // урок начат — с первого ответа
    /* аналитика: lesson_start — активность, на каждый урок; first_lesson_start — шаг воронки, один раз с
       устройства (docs/mechanics.md, «Аналитика») */
    if (!started) { setStarted(true); update(startLesson); if (run.mode === 'lesson') { track('lesson_start', { lesson: run.lessonId }); trackOnce('first_lesson_start'); } }
    const firstTime = !(orig in a.first);
    // верно с первого раза: собранное с падениями домино выполнено, но не с первого раза
    const firstOk = r.ok && !r.partial;
    const ms = activeNow() - a.itemStart;
    /* рекорд мини-игры — после каждой сыгранной партии, и когда игра вернулась после ошибки: экран итогов
       сравнивает с сохранённым рекордом, и несохранённый лучший счёт давал потом ложный «новый рекорд» */
    if (GAME_KINDS.includes(cur.kind) && answer && answer.score) update((s) => recordBest(s, cur.id, answer.score));
    if (firstTime) {
      a.first[orig] = firstOk;
      // аналитика без персональных данных: верно ли с первой попытки — по упражнению (api/events.js)
      track(firstOk ? 'ex_first_try_ok' : 'ex_first_try_fail', { exercise: String(cur.of || cur.id), ok: firstOk, ms });
      setLog((l) => [...l, firstOk]);
      if (firstOk && run3 >= 1) setPulse((p) => p + 1);
      // встреченное упражнение: в повторение и проверки первыми пойдут те, что виделись реже
      const seenId = cur.of || cur.id;
      update((s) => recordSeen(recordAttempt(s, cur.kind, firstOk, ms, { lesson: cur.lesson || null }), seenId));
      if (GAME_KINDS.includes(cur.kind) && answer && answer.score) a.bonus += gameXp(answer.score);
      if (GAME_KINDS.includes(cur.kind) && answer) a.game = { kind: cur.kind, right: answer.right, answered: answer.answered, ok: r.ok };
    }
    if (r.ok) {
      a.solved.add(orig);
      // похожая задача вместо исходной отвечает за исходную: ошибка по ней снимается, подсказка переходит
      const baseId = cur.of || cur.id;
      // ошибка решена в практике или верно с первой попытки на повторении в уроке — уходит из «Повторить ошибки»
      if (run.mode === 'practice' || (cur.review && firstTime && firstOk)) update((s) => resolveMistake(s, baseId));
      /* «Работа над ошибками» — ошибка снимается, когда урок пройден целиком: решили половину и вышли — ошибок
         не стало меньше, и обязательный урок не пропадает с дороги непройденным */
      if (run.mode === 'fix') a.fixed.add(baseId);
      // решено с подсказкой (или домино собрано с падениями) — невидимо уходит в «Повторение» пораньше; без подсказки — снимается
      const helped = !!a.hinted[orig] || !!r.partial;
      update((s) => (helped ? addHinted(s, baseId) : clearHinted(s, baseId)));
      // та же задача ждёт повторения в учебнике — это и есть её повторение (review-sync.js)
      if (!helped) update((p) => afterPathAnswer(p, baseId), { whole: true });
      // серия: с третьего верного подряд каждый — ещё +1 опыта (огонёк в шапке показывает «+1»)
      if (firstTime && firstOk) { a.bonus += streakBonus(run3 + 1); setRun3(run3 + 1); } else if (r.partial) setRun3(0);
      // у темы урока — свои звуки ответа (docs/mechanics.md, «Темы урока»)
      Audio.play(answerSound(skin, true)); vibrate(15);
    } else {
      setRun3(0);
      Audio.play(answerSound(skin, false)); vibrate([30, 40, 30]);
      // в «Повторить ошибки» — только то, что там можно решить: мини-игра и открытый вопрос — не задача на повтор
      if ((run.mode === 'lesson' || run.mode === 'level') && canPractice(cur.of || cur.id)) update((s) => addMistake(s, cur.of || cur.id));
      // повтор в конце урока — не та же задача: новые числа или похожий вопрос на ту же мысль;
      // возвращается ОДИН раз, а не до победного: новичок, отвечая наугад, видел одно задание
      // по пять раз. Не вышло и во второй — урок идёт дальше, задача ждёт в «Повторить ошибки»
      // замены нет (та же задача) — повтора нет: ждёт в «Повторить ошибки»
      const copy = retryable && !cur.noRetry && !cur.retry ? retryOf(cur, Math.random, queue.map((q) => q.of || q.id)) : null;
      if (retryWorth(copy)) {
        a.retries += 1;
        requeued = true;
        setQueue((q) => [...q, { ...copy, uid: `${cur.uid}r${a.retries}`, orig, retry: true }]);
      }
      else a.solved.add(orig);
    }
    setAnim((x) => ({ k: x.k + 1, kind: r.ok ? 'flash' : 'shake' }));
    wrongRun.current = r.ok ? 0 : wrongRun.current + 1;
    const say = pickPhrase(situation({ ok: r.ok, streak: firstOk && firstTime ? run3 + 1 : 0, hinted: !!a.hinted[orig] || !!r.partial, retry: !!cur.retry, wrongRun: wrongRun.current }), said.current);
    setFb({ ok: r.ok, why: r.why, say, skipped: !!r.skipped, partial: !!r.partial, requeued });
    // украшение урока отзывается на ответ
    if (!r.skipped) tellAnswer(r.ok);
  };
  const finish = () => {
    const a = acc.current;
    if (run.mode === 'try') {
      const firstOk = Object.values(a.first).filter(Boolean).length;
      Audio.play('register'); vibrate([20, 30, 20]);
      setResult({ tryOn: true, xp: 0, accuracy: total ? (firstOk / total) * 100 : 0, mistakes: total - firstOk, firstOk });
      setStage('done');
      return;
    }
    // подсказка ничем не наказывается: верно с первой попытки — полный опыт
    const firstOk = Object.values(a.first).filter(Boolean).length;
    const mistakes = Object.values(a.first).filter((x) => !x).length;
    // вступительный тест может закончиться раньше — точность по заданным вопросам
    const asked = run.mode === 'placement' ? Object.keys(a.first).length : total;
    const accuracy = asked ? (firstOk / asked) * 100 : 0;
    const ms = activeNow();
    const now = Date.now();
    let xp = 0; let pass = null; let opened = null;
    /* Честная работа (src/learn/rewards.js, fairRun): точность с первой попытки ниже 60% или среднее время на вопрос
       меньше трети нормы — монеты «За урок» и печати не выдаются. Норма — сумма SECONDS заданий урока. Автотест
       отвечает мгновенно, поэтому скорость он проверяет, только если сам попросил (ems-fair-test). */
    const normMs = plan.items.reduce((sum, it) => sum + (it.seconds || SECONDS[it.kind] || 0), 0) * 1000;
    let speedOn = true; try { speedOn = !(navigator.webdriver && localStorage.getItem('ems-fair-test') !== '1'); } catch { /* приватный режим */ }
    const unfair = run.mode === 'lesson' && !diamond ? fairRun({ accuracy, ms, normMs, checkSpeed: speedOn }) : null;
    const done = { accuracy, now, seconds: ms / 1000, kind: lesson ? lesson.kind : null, mode: run.mode };
    let apply;
    if (run.mode === 'lesson') {
      track('lesson_done', { lesson: run.lessonId, ms });
      trackOnce('first_lesson_done');
      xp = lessonXp({ firstTry: firstOk, replay, diamond, bonus: a.bonus });
      apply = (s) => finishLesson(s, run.lessonId, { xp, ...done, diamond, held: !!unfair });
      dropResume(run.lessonId);
    } else if (run.mode === 'check') {
      pass = mistakes <= plan.passMistakes;
      xp = firstOk * XP.correct + a.bonus;
      const ids = run.levelId ? levelUnits(run.levelId).map((u) => u.id) : [run.unitId];
      // сданный тест уровня засчитывает и его большое повторение
      apply = (s) => { const t = finishLesson(s, null, { xp, ...done }); if (!pass) return t; const u = ids.reduce((x, id) => passUnit(x, id, { ace: mistakes === 0, now }), t); return run.levelId ? finishLevelReview(u, run.levelId, { accuracy, now }) : u; };
    } else if (run.mode === 'level') {
      // большое повторение: пройдено с любым результатом, 80%+ — уровень подтверждён
      pass = accuracy >= LEVEL_REVIEW_OK;
      xp = firstOk * XP.correct + a.bonus;
      apply = (s) => finishLevelReview(finishLesson(s, null, { xp, ...done }), run.levelId, { accuracy, now });
    } else if (run.mode === 'placement') {
      // открытые тестом юниты — как сданные проверкой; тест не засчитывается уроком дня
      opened = placementOpened(plan.items, a.first);
      apply = (s) => setPlacement(opened.reduce((t, u) => passUnit(t, u, { now }), s), opened, now);
    } else {
      if (run.mode === 'practice') dropResume(resumeKey);
      xp = firstOk * XP.correct + a.bonus;
      // «Работа над ошибками» пройдена — Путь открыт дальше; второй такой в этом юните не будет
      apply = (s) => {
        if (run.mode !== 'fix') return finishLesson(s, null, { xp, ...done });
        const solved = [...a.fixed].reduce((t, id) => resolveMistake(t, id), s);
        return markFixed(finishLesson(solved, null, { xp, ...done }), run.unitId, now);
      };
      if (run.mode === 'fix') dropResume(resumeKey);
    }
    // купленный в лавке «двойной опыт»: пока действует, опыт за урок, практику и проверку — вдвое
    // (apply читает xp в момент вызова — удвоенный)
    const boosted = xp > 0 && boostActive(learn, now);
    if (boosted) xp *= 2;
    // монеты за урок и всё, что он выполнил: цель дня, задания, серия, печати
    // с индексацией месяца (docs/mechanics.md, «Индексация наград»)
    const confirmed = run.mode === 'level' && levelConfirmed(learn, run.levelId);
    // повтор урока, за который монеты были придержаны, платит как первое прохождение
    const owed = run.mode === 'lesson' && replay && !diamond && !hasClaim(learn, `l:${run.lessonId}`) && !!(learn.lessons[run.lessonId] || {}).held;
    const paidAs = owed ? false : replay;
    const coins = unfair ? 0 : indexed(runCoins({ mode: run.mode, replay: paidAs, accuracy, pass, items: total, diamond, gem, confirmed }), now);
    const key = unfair ? null : runKey({ mode: run.mode, lessonId: run.lessonId, replay: paidAs, diamond, gem, levelId: run.levelId, pass, confirmed });
    const full = (s) => { const t = earn(apply(s), coins, key, now); return settle(t, courseCtx(t), now, { seals: !unfair }); };
    const preview = full(learn);
    // первый урок дня продлил серию — огонёк загорается на итогах крупно
    const before = streak(learn, now); const after = streak(preview.s, now);
    const streakUp = !before.today && after.today ? after.days : 0;
    update((s) => full(s).s);
    // касса: урок сдан
    Audio.play('register'); vibrate([20, 30, 20, 30, 60]);
    // иногда после урока — «Забег с другом?»: есть друг, бывший в сети за неделю, и не чаще раза в день
    let raceFriends = null;
    if (run.mode === 'lesson' && !guest && raceOffersOn()) {
      let offered = null; try { offered = localStorage.getItem(RACE_OFFER_KEY); } catch { /* приватный режим */ }
      // автотест карточки забега просит её явно (ems-race-test): иначе она — по жребию дня
      let always = false; try { always = !!navigator.webdriver && localStorage.getItem('ems-race-test') === '1'; } catch { /* приватный режим */ }
      raceFriends = raceOffer(friendsState(), preview.s, now, offered, always);
      if (raceFriends) { try { localStorage.setItem(RACE_OFFER_KEY, dayOf(now)); } catch { /* приватный режим */ } }
    }
    // из него — за серии и мини-игру (на повторе урока опыт — десятая часть, разбивку не показываем)
    const bonus = run.mode === 'lesson' && replay && !diamond ? 0 : a.bonus * (boosted ? 2 : 1);
    setResult({ xp, bonus, accuracy, ms, credit: creditedSeconds(ms / 1000, now), pass, mistakes, coins: key && hasClaim(learn, key) ? 0 : coins, gains: preview.gains, opened, boosted, streakUp, game: a.game || null, raceFriends, unfair });
    setStage('done');
  };
  const next = () => {
    Audio.play('paper');
    if (feed && cur && fb) setHistory((h) => [...h, { type: 'q', key: `q:${cur.uid}`, inst: marked, resp, fb }]);
    // отвеченное задание — «предыдущая карточка» (мини-игру заново не показываем: её не переиграть)
    if (!feed) setPrevShot(cur && fb && !fb.empty && !GAME_KINDS.includes(cur.kind) ? { type: 'ex', inst: marked, resp, fb } : null);
    setPeek(false);
    if (pos + 1 >= queue.length) { finish(); return; }
    // вступительный тест: пятёрка юнита провалена — дальше спрашивать незачем
    if (run.mode === 'placement' && cur && placementFailed(plan.items, acc.current.first, cur.placeUnit)) { finish(); return; }
    setPos(pos + 1); setResp(null); setFb(null); setSel(null); setTerm(null); setCalcOpen(false); setHow(false);
    acc.current.itemStart = activeNow();
    if (cardFor(queue[pos + 1])) setStage('card');
  };
  const openTerm = (id) => {
    Audio.play('tick');
    // слово мира («кр.») — не подсказка к решению
    if (!fb && orig && !isWorldTerm(id)) acc.current.hinted[orig] = true;
    setTerm(id);
  };
  const termCtx = useMemo(() => ({ ...noopCtx, onTerm: openTerm }), // eslint-disable-next-line react-hooks/exhaustive-deps
    [orig, fb]);
  /* урок сохраняется с первого шага и продолжается с того же места: при выходе
     крестиком, после каждого ответа и когда страницу закрывают или прячут — закрытый браузер и
     перезагрузка больше не теряют урок (жалоба: «случайно закрыл браузер — всё слетело») */
  const snapshot = () => {
    if ((run.mode !== 'lesson' && run.mode !== 'fix' && run.mode !== 'practice') || stage === 'done') return;
    const a = acc.current;
    const checked = fb && !fb.empty;
    const at = checked ? pos + 1 : pos;
    const lastFeedback = at >= queue.length ? fb : null;
    if (!queue.length) return;
    saveResume(resumeKey, {
      plan: { items: plan.items, cards: plan.cards, seconds: plan.seconds, diamond }, queue, pos: Math.min(at, queue.length - 1),
      first: a.first, hinted: a.hinted, solved: [...a.solved], retries: a.retries, elapsed: activeNow(), game: a.game,
      ...(lastFeedback ? { lastFeedback, lastAnswer: resp } : {}),
      cardsSeen: [...cardsSeen.current], cardIdx: stage === 'card' && !checked ? cardIdx : 0, started, log, kind: cur ? cur.kind : 'choice', history, bonus: a.bonus, fixed: [...a.fixed],
    });
  };
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;
  // после каждого ответа и шага — свежий снимок
  useEffect(() => { snapRef.current(); }, [pos, fb, stage, queue.length, started, cardIdx]);
  // страницу закрывают, перезагружают или уводят в фон (телефон) — снимок на самом свежем месте
  useEffect(() => {
    const save = () => snapRef.current();
    const hidden = () => { if (document.visibilityState === 'hidden') save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hidden); };
  }, []);
  // вышли, не дойдя до конца: на каком шаге — обезличенный счётчик (docs/mechanics.md, «Аналитика»)
  const quitMark = () => { if (run.mode === 'lesson' && started && stage !== 'done') track('lesson_quit', { lesson: run.lessonId, step: Math.min(99, pos + 1) }); };
  const leave = () => { quitMark(); snapshot(); onClose(); };
  // пустой план (упражнения ошибок убраны из курса) — сразу итог
  useEffect(() => { if (stage === 'work' && !cur && !result) finish(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, cur, result]);
  // до первого ответа выход ничего не стоит и не спрашивает
  const exit = () => { if (stage === 'done' || !started || run.mode === 'try') { quitMark(); onClose(); } else setAsking(true); };
  /* урок — запись истории (src/lib/route.js): «Назад» браузера — как крестик: посреди урока спрашивает «Выйти из урока?»
     (урок остаётся открытым, поэтому false — запись возвращается в историю), на итогах — закрывает. Саму запись держит
     вкладка (src/learn.jsx): она ставит её в тот же миг, когда закрывается карточка урока, — файл урока ещё грузится */
  backRef.current = () => { if (stage === 'done' || !started || run.mode === 'try') { quitMark(); onClose(); return undefined; } setAsking(true); return false; };
  useEffect(() => () => { backRef.current = null; }, [backRef]);
  // термины условия — с подсказками; варианты ответа не размечаем: нажатие по ним — это выбор
  const marked = useMemo(() => (cur ? { ...cur, prompt: markTerms(cur.prompt) } : null), [cur]);
  respRef.current = resp;
  const inst = marked ? { ...marked, _sel: sel, _setSel: setSel, _resp: respRef, _calc: calcOpen, _setCalc: setCalcOpen, _best: (learn.best || {})[marked.id] || 0 } : null;
  const title = run.mode === 'lesson' ? `${diamond ? 'Алмазный уровень: ' : ''}${lesson.title}` : run.mode === 'level' ? `Большое повторение: ${LEVEL_BY_ID[run.levelId].title.toLowerCase()} уровень` : run.mode === 'check' ? (run.levelId ? `Тест уровня «${LEVEL_BY_ID[run.levelId].title}»` : 'Проверка юнита') : run.mode === 'placement' ? 'Вступительный тест' : run.mode === 'fix' ? 'Работа над ошибками' : run.mode === 'try' ? `Примерка темы «${skin ? skin.title : ''}»` : run.mode === 'exam' ? `${run.test || 'ЕГЭ и ОГЭ'}: часть 1` : 'Практика';

  const kindName = cur ? KIND_LABEL[cur.kind] : '';
  // плашка ответа в нижней панели — одна на все виды уроков: её видно без прокрутки
  const verdictBar = inst && fb && !fb.empty ? (
    <AnswerBar ok={fb.ok} plain={feed} stamp={GAME_KINDS.includes(inst.kind) ? (fb.ok ? 'Игра засчитана' : 'Игра без зачёта') : inst.kind === 'open' ? (fb.skipped ? 'Вопрос пропущен' : 'Ответ записан') : null}
      say={GAME_KINDS.includes(inst.kind) || inst.kind === 'open' ? null : fb.say} className={fb.ok ? 'ds-flash' : ''} key={`fb${anim.k}`}>
      <div className="ln-fb-body" data-testid="ex-feedback" data-ok={String(fb.ok)} data-partial={String(!!fb.partial)}>
        {inst.kind === 'open' && inst.explain && (
          <div className="tb-body" style={{ fontSize: 15, color: 'inherit' }} data-testid="open-review"><b>Разбор.</b> <Blocks blocks={inst.explain} ctx={noopCtx} /></div>
        )}
        {/* свой ответ проверяет Инфля — баллы по критериям и что добавить (src/grade-box.jsx); без помощника — только разбор */}
        {inst.kind === 'open' && !fb.skipped && typeof resp === 'string' && (
          <GradeBox key={inst.uid} task={{ id: inst.id, prompt: flatText(inst.prompt), criteria: inst.criteria || OPEN_CRITERIA, sample: flatText(inst.explain) }} work={resp} onPhase={setGradePhase} />
        )}
        {GAME_KINDS.includes(inst.kind) && <div style={{ fontSize: 15 }} data-testid="game-result">{gameLine(inst, resp)}{!fb.ok && ` Для зачёта нужно: ${answerText(inst)}.`}</div>}
        {/* «не засчитано» читалось как «урок не засчитан» — а урок с игрой пройден в любом случае (docs/mechanics.md) */}
        {GAME_KINDS.includes(inst.kind) && !fb.ok && run.mode === 'lesson' && <div style={{ fontSize: 15, marginTop: 4 }} data-testid="game-lesson-note">Урок это не отменяет — он будет пройден, только без алмаза.</div>}
        {/* «Соедините»: не абзац со всеми парами, а сколько неверных — сами пары отмечены на карточках */}
        {!fb.ok && inst.kind === 'match' && <div style={{ fontSize: 15 }} data-testid="match-summary">Неверных пар: {inst.left.filter((l) => (resp || {})[l.key] !== l.key).length} из {inst.left.length} — они отмечены красным, под каждой — верный термин.</div>}
        {!fb.ok && !GAME_KINDS.includes(inst.kind) && inst.kind !== 'match' && <div style={{ fontSize: 15 }}>Правильно: <b>{answerText(inst)}</b></div>}
        {(!fb.ok || fb.partial) && fb.why && <div style={{ fontSize: 15, marginTop: 4, lineHeight: 1.5 }} data-testid="ex-why"><Inline nodes={fb.why} ctx={noopCtx} /></div>}
        {/* расчёт-вариант: и при узнанной ошибке (fb.why) показываем решение по шагам — иначе видно «Правильно: 6 кр.», а откуда 6, непонятно (жалоба ct-l1) */}
        {!fb.ok && (!fb.why || inst.variant) && inst.explain && !inst.steps && <div className="tb-body" data-testid="ex-solution" style={{ fontSize: 15, marginTop: 4, color: 'inherit' }}><Blocks blocks={inst.explain} ctx={noopCtx} /></div>}
        {!fb.ok && inst.explain && inst.steps && <StepsExplain blocks={inst.explain} key={inst.uid} />}
        {/* верный ответ на расчёт — ход решения по кнопке: важно не только число, но и почему так считают */}
        {fb.ok && inst.explain && !GAME_KINDS.includes(inst.kind) && inst.kind !== 'open' && (
          how ? <div className="tb-body" style={{ fontSize: 15, marginTop: 6, color: 'inherit' }} data-testid="ex-how"><Blocks blocks={inst.explain} ctx={noopCtx} /></div>
            : <button type="button" className="ln-how" data-testid="ex-how-open" onClick={() => { Audio.play('paper'); setHow(true); }}>Как решать</button>
        )}
        {/* пожаловаться именно на разбор: верный ответ, «почему» и ход решения — прямо здесь, под ними */}
        {!GAME_KINDS.includes(inst.kind) && (!fb.ok || inst.explain || fb.why) && (
          <div className="ln-explain-flag">
            <ReportFlag withText label="Ошибка в разборе?" testid="report-explain"
              context={() => ({ ...exerciseContext(inst, { lesson, resp: respRef.current, correct: answerText(inst), mode: run.mode }), part: 'разбор' })} />
          </div>
        )}
        {!fb.ok && retryable && !inst.noRetry && !inst.hard && (
          <div className="ds-sub" style={{ fontSize: 13.5, marginTop: 4 }} data-testid="retry-note">
            {inst.retry ? (run.mode === 'practice' || run.mode === 'fix' ? 'Ничего страшного: задача останется в «Повторить ошибки».' : 'В этом уроке она больше не вернётся — подождёт в «Повторить ошибки».')
              : !fb.requeued ? (run.mode === 'lesson' ? 'Похожего вопроса в уроке нет — задача подождёт в «Повторить ошибки».' : 'Ничего страшного: задача останется в «Повторить ошибки».')
                : feed ? 'Похожий вопрос вернётся в конце урока — один раз.' : 'Похожая задача вернётся в конце урока — один раз.'}
          </div>
        )}
        {/* трудная задача: вернётся один раз; не знаете, как решать, — можно убрать из повторения (docs/mechanics.md) */}
        {!fb.ok && retryable && inst.hard && (
          <div className="ln-hard-note" data-testid="hard-note">
            <span className="ds-sub">{dropped ? 'Убрано из повторения. Решить её можно в учебнике.' : inst.retry || !fb.requeued ? 'В этом уроке задача больше не вернётся.' : 'Задача вернётся в конце урока — один раз.'}</span>
            {!dropped && <button type="button" className="ln-how" data-testid="drop-review" onClick={dropHard}>Убрать из повторения</button>}
          </div>
        )}
      </div>
      {/* «Дальше» — под прокруткой разбора, всегда на виду (жалоба mvssly7o: «Как решать» на весь экран, не закрыть) */}
      {/* письменный ответ — «Дальше» после разбора Инфли (жалоба 30.11, tr-radio-air-q: «почему „Дальше“ доступна до того, как
          был проведён разбор»); помощник недоступен или ответил ошибкой — сразу */}
      <Button variant={fb.ok ? 'ok' : 'warm'} wide onClick={next} autoFocus disabled={inst.kind === 'open' && gradePhase === 'wait'} data-testid="lesson-next" style={{ marginTop: 12, flex: 'none' }}>
        {inst.kind === 'open' && gradePhase === 'wait' ? 'Инфля проверяет…' : 'Дальше'}</Button>
    </AnswerBar>
  ) : null;
  const unitId = lesson ? lesson.unitId : run.unitId;
  // задание для помощника: что видит ученик, верный ответ, разбор и (после ответа) его ответ — api/_lib/ask-prompt.js
  // карточка шага: о чём она — для разговора в режиме book (как фрагмент учебника)
  const cardAskContext = (c) => ({
    kind: lesson ? LESSON_KIND[lesson.kind] || '' : '', unit: unitId ? placeOf(unitId).place : '', lesson: lesson ? lesson.title : title,
    chapter: lesson ? lesson.title : title, text: `${c && c.title ? `${c.title}. ` : ''}${flatText(c && c.text)}`.slice(0, 2400),
  });
  const askContext = (it) => {
    if (!it) return {};
    const answered = !!fb && !fb.empty; const r = respRef.current;
    const picked = it.options && r != null ? it.options.find((o) => o.key === r) : null;
    return {
      kind: KIND_LABEL[it.kind] || it.kind, unit: unitId ? placeOf(unitId).place : '', lesson: lesson ? lesson.title : title,
      prompt: flatText(it.prompt), options: (it.options || []).map((o) => flatText(o.text)).filter(Boolean),
      correct: answerText(it), explain: flatText(it.explain),
      // ответ ученика словами (src/learn/course.js, describeAnswer); засчитано с ошибками (домино падало) — не «верно»
      answer: !answered ? '' : `${picked ? flatText(picked.text) : describeAnswer(it, r)}${fb.why ? ` (разбор: ${flatText(fb.why)})` : ''}`.slice(0, 600),
      ok: answered ? !!fb.ok && !fb.partial : null,
    };
  };

  return (
    <DsRoot theme={skin ? skinTheme(skin) : dsThemeId()} accent={color} className={`ln-overlay lesson-ui${skin ? ' sk-on' : ''}`} data-unit={unitId} data-testid="lesson" data-mode={run.mode} data-diamond={diamond ? 'true' : undefined} role="dialog" aria-label={title}
      data-peek={peek && prevShot && stage !== 'done' ? 'true' : undefined} data-skin={skin ? skin.key : undefined} style={{ ...(skin ? skinVars(skin) : null), display: hidden ? 'none' : undefined }}>
      <ArtStyle /><style>{CSS + PLAY_CSS + FEED_CSS + REPORT_CSS + MODEL_CSS + DOMINO_CSS + (sketch ? SKETCH_CSS : '') + (skin ? SKIN_CSS : '')}</style>
      {skin && <LessonSkin id={skin.id} />}
      <h1 className="ds-sr">{title}</h1>
      <div className="ln-head" ref={headRef}>
        {stage !== 'done' && <IconButton label="Выйти из урока" icon={X} data-nav="back" onClick={exit} />}
        {/* на одну карточку назад — касанием отрезка перед текущим на полосе прогресса; идущую мини-игру не прерываем */}
        <ProgressChart answers={log} total={total} pulse={pulse}
          onBack={!feed && stage !== 'done' && prevShot && !peek && !(stage === 'work' && cur && GAME_KINDS.includes(cur.kind) && !fb) ? () => { Audio.play('paper'); setPeek(true); } : null}
          onForward={peek && prevShot && stage !== 'done' ? () => { Audio.play('paper'); setPeek(false); } : null} />
        {/* Инфля надувается с каждым верным ответом подряд и мягко сдувается после ошибки */}
        <StreakFlame n={run3} plus={!(run.mode === 'lesson' && replay && !diamond)} />
        {/* «Спросить Инфлю» — касанием самой Инфли (пункт владельца 29.11: «не надо отдельную кнопку — там уже есть Инфля»);
            пока разговор открыт, она в нём, а в шапке её нет */}
        {askable ? (
          <button type="button" ref={inflaRef} className={`ln-infla-ask${ask ? ' gone' : ''}${(fb && !fb.empty && !fb.ok) || !askSeen ? ' nudge' : ''}`} data-testid="ask-open"
            data-mode={askTarget === 'card' ? 'book' : fb && !fb.empty ? 'after' : 'before'} aria-label="Спросить Инфлю" aria-haspopup="dialog" aria-expanded={ask} onClick={openAsk}>
            <InflaMeter streak={run3} mood={fb && !fb.empty ? (fb.ok ? 'joy' : 'cheer') : 'hello'} size={34} />
          </button>
        ) : askWhy && askWhy !== 'noauth' && !guest ? (
          /* помощник недоступен — касание не молчит: что не так, и ещё одна попытка дозваться */
          <button type="button" className="ln-infla-ask" data-testid="ask-unavailable" data-why={askWhy} aria-label="Спросить Инфлю — помощник недоступен"
            onClick={() => {
              Audio.play('tick');
              setInflaSay(askWhy === 'off' ? 'Нейросеть сейчас не подключена — спросить пока нельзя' : 'Не дозвалась до нейросети — пробую ещё раз…');
              // дозвалась — сразу открываем разговор; нет — говорим, что не так
              checkAsk(true).then((st) => { if (st.on) { setInflaSay(''); openAsk(); } else if (st.why === 'down') setInflaSay('Нет связи с нейросетью — попробуйте через минуту'); });
            }}>
            <InflaMeter streak={run3} mood={fb && !fb.empty ? (fb.ok ? 'joy' : 'cheer') : 'hello'} size={34} />
            {inflaSay && <span className="ln-infla-say" role="status" data-testid="ask-unavailable-say">{inflaSay}</span>}
          </button>
        ) : <InflaMeter streak={run3} mood={fb && !fb.empty ? (fb.ok ? 'joy' : 'cheer') : 'hello'} size={34} />}
        {/* музыка прямо в уроке (пункт владельца 16.11: «в уроке нигде нет переключения музыки»): тот же проигрыватель */}
        <AudioControls wave learn icon={Music} label="Музыка" testid="lesson-music" className="ln-music" />
      </div>
      {/* украшение урока из лавки — живое, его можно трогать */}
      {/* колыбель — на подставке сбоку (урок не сдвигается), гирлянда и мобиле — полосой под шапкой */}
      {desk && stage !== 'done' && (desk === 'desk-cradle' ? <><style>{CRADLE_CSS}</style><CradleStand id={desk} /></> : <div className="ln-desk" ref={deskRef}><DeskDecor id={desk} height={48} /></div>)}

      {/* разговор с Инфлей — один на урок: о карточке на экране или о задании (askTarget) */}
      {ask && askable && (
        <React.Suspense fallback={null}>
          {askTarget === 'card'
            ? <AskPanel context={cardAskContext(cardNow)} mode="book" threadKey={askThread.current} topic={askTopic(cardNow, null)} onClose={() => setAsk(false)} origin={inflaRef} onBuy={() => buyAskPack({ learn, update })} />
            : <AskPanel context={askContext(inst || cur)} mode={fb && !fb.empty ? 'after' : 'before'} threadKey={askThread.current} topic={askTopic(null, inst || cur)} onAsked={asked} onClose={() => setAsk(false)} origin={inflaRef} onBuy={() => buyAskPack({ learn, update })} />}
        </React.Suspense>
      )}
      {asking && (
        <Sheet label="Выйти из урока?" onClose={() => setAsking(false)}>
          <div style={{ textAlign: 'center' }}>
            <Heading level={2} title="Выйти из урока?" sub={run.mode === 'lesson' ? 'Прогресс урока сохранится — продолжить можно в течение суток.' : 'Эту проверку можно будет пройти заново.'} />
            <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
              <Button wide onClick={() => setAsking(false)} autoFocus>Продолжить урок</Button>
              <Button variant="ghost" wide onClick={leave} style={{ '--u': 'var(--ds-bad-btn)' }}>Выйти</Button>
            </div>
          </div>
        </Sheet>
      )}

      {/* «предыдущая карточка» — слой поверх тела урока (шапка остаётся видна); текущий экран под ним
          не закрывается: ответ, ход игры и прокрутка целы. Начинается под полосой украшения: раньше гирлянда
          ложилась на строку «Предыдущая карточка» и флажок (жалоба ученика, mc-sum: «сломана предыдущая карточка с аксессуаром») */}
      {peek && prevShot && stage !== 'done' && (
        <div className="ln-peek" data-testid="lesson-peek-layer" style={{ top: (headRef.current ? headRef.current.offsetHeight : 64) + (deskRef.current && deskRef.current.isConnected ? deskRef.current.offsetHeight : 0) }}>
          <div className="ln-body"><div className="ln-inner lesson-surface lesson-enter" data-testid="lesson-peek" data-type={prevShot.type}>
            {/* и на прошлой карточке можно пожаловаться: нажали «Дальше» на автомате — вернулись и отметили */}
            <div className="ln-kind ds-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ArrowLeft size={14} aria-hidden="true" />Предыдущая карточка<span style={{ flex: 1 }} />
              <ReportFlag context={() => (prevShot.type === 'card' ? stepContext(prevShot.card, lesson, prevShot.kind || 'Предыдущая карточка')
                : exerciseContext(prevShot.inst, { lesson, resp: prevShot.resp, correct: answerText(prevShot.inst), mode: run.mode }))} />
            </div>
            {prevShot.type === 'card' ? (
              <>
                <h2 className="ds-h1" style={{ fontSize: 25 }}>{prevShot.heading}</h2>
                <div className="ds-text" style={{ marginTop: 14 }}><Inline nodes={prevShot.card.text} ctx={noopCtx} /></div>
                {prevShot.card.remember && <StepRemember tex={prevShot.card.remember} />}
                {/* обозначения — и у карточки, к которой вернулись (жалоба 01.12, bz-i2-var: «куда исчезла расшифровка аббревиатур») */}
                <StepLegend nodes={prevShot.card.remember ? [...prevShot.card.text, { t: 'math', v: prevShot.card.remember }] : prevShot.card.text} unitId={unitId} />
                {prevShot.card.chart ? <MiniChart type={prevShot.card.chart} attrs={prevShot.card.attrs} /> : prevShot.card.pic ? <Pic name={prevShot.card.pic} /> : null}
              </>
            ) : (
              <>
                <ExerciseView inst={prevShot.inst} ctx={noopCtx} resp={prevShot.resp} setResp={() => {}} locked fb={prevShot.fb} onSubmit={() => {}} />
                <div className={`ln-peek-verdict ${prevShot.fb.ok ? 'ok' : 'bad'}`} data-testid="lesson-peek-verdict">
                  {prevShot.fb.ok ? <b>Вы ответили верно.</b> : <>Правильно: <b>{answerText(prevShot.inst)}</b></>}
                  {!prevShot.fb.ok && prevShot.fb.why && <div style={{ marginTop: 4 }}><Inline nodes={prevShot.fb.why} ctx={noopCtx} /></div>}
                  {prevShot.inst.explain && prevShot.inst.kind !== 'open' && <div className="tb-body" style={{ fontSize: 15, marginTop: 6, color: 'inherit' }}><Blocks blocks={prevShot.inst.explain} ctx={noopCtx} /></div>}
                </div>
              </>
            )}
          </div></div>
          <div className="ln-foot"><div className="ln-inner">
            <Button wide variant="secondary" data-testid="lesson-peek-return" autoFocus onClick={() => { Audio.play('paper'); setPeek(false); }}>Вернуться</Button>
          </div></div>
        </div>
      )}

      {!feed && stage === 'card' && cur && cardFor(cur) && (() => {
        const list = cardFor(cur);
        const c = list[Math.min(cardIdx, list.length - 1)];
        const last = cardIdx >= list.length - 1;
        const firstStep = lesson && c.id === lesson.idea?.id;
        const kind = lesson ? lesson.kind : 'intro';
        const heading = firstStep ? bareTitle(lesson.title) : c.title;
        // подпись над карточкой: вид урока на первой, дальше — «шаг», «слово», «итог N из M»
        const eyebrow = firstStep ? LESSON_KIND[kind] : kind === 'summary' ? `Итог ${cardIdx + 1} из ${list.length}` : kind === 'words' ? `Слово ${cardIdx + 1} из ${list.length}`
          : kind === 'story' ? 'История продолжается' : kind === 'listen' ? 'Слушаем дальше' : 'Шаг дальше';
        const go = () => {
          Audio.play('paper');
          setPrevShot({ type: 'card', card: c, heading, kind }); setPeek(false);
          if (!last) { setCardIdx(cardIdx + 1); return; }
          cardsSeen.current.add(cur.uid); acc.current.itemStart = activeNow(); setCardIdx(0); setStage('work');
        };
        const picture = <CardPicture c={c} />;
        // «Слова» — колода со своими кнопками: вспомнить, открыть, «Знаю» / «Ещё раз»
        if (c.flash) {
          const done = () => { setPrevShot(null); setPeek(false); cardsSeen.current.add(cur.uid); acc.current.itemStart = activeNow(); setCardIdx(0); setStage('work'); };
          return (
            <WordDeck key={cur.uid} cards={list} onDone={done}
              body={(inner) => (
                <div className="ln-body"><div className="ln-inner lesson-surface lesson-enter" data-testid="lesson-card" data-style="flash">
                  <div className="ds-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span className="ln-kind" style={{ margin: 0 }}>{LESSON_KIND.words}</span><span style={{ flex: 1 }} />
                    <ReportFlag context={() => stepContext(c, lesson, 'Слова')} />
                  </div>
                  {inner}
                </div></div>
              )}
              foot={(buttons) => <div className="ln-foot"><div className="ln-inner">{buttons}</div></div>} />
          );
        }
        // «Откройте сами» — исследование со своей кнопкой: дальше — с четырёх разных цен
        if (c.discover) {
          return (
            <DiscoverDay key={`${cur.uid}:${c.id}`} card={c} onDone={go}
              body={(inner) => (
                <div className="ln-body"><div className="ln-inner lesson-surface lesson-enter" data-testid="lesson-card" data-style="discover">
                  <div className="ds-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span className="ln-kind" style={{ margin: 0 }}>Откройте сами</span><span style={{ flex: 1 }} />
                    <ReportFlag context={() => stepContext(c, lesson, 'Откройте сами')} />
                  </div>
                  {inner}
                </div></div>
              )}
              foot={(button) => <div className="ln-foot"><div className="ln-inner">{button}</div></div>} />
          );
        }
        return (
          <>
            <div className="ln-body"><div className="ln-inner lesson-surface lesson-enter" data-testid="lesson-card" data-style={kind} key={c.id}>
              <div className="ds-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span className="ln-kind" style={{ margin: 0 }}>{eyebrow}</span><span style={{ flex: 1 }} />
                <ReportFlag context={() => stepContext(c, lesson, eyebrow)} />
              </div>
              {kind === 'summary' ? (
                <Card>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Rosette size={54} opacity={0.6}><span className="ds-num" style={{ fontSize: 20, fontWeight: 700, color: 'var(--u-ink)' }}>{cardIdx + 1}</span></Rosette>
                    <h2 className="ds-h2" style={{ flex: 1 }}>{heading}</h2>
                  </div>
                  <div className="ds-text" style={{ marginTop: 12 }}><Inline nodes={c.text} ctx={noopCtx} /></div>
                  <StepLegend nodes={c.text} unitId={unitId} />
                  {picture}
                </Card>
              ) : (
                <>
                  {/* Инфля уже в шапке урока — вторая рядом с заголовком шага лишняя */}
                  <h2 className="ds-h1" style={{ fontSize: 25 }}>{heading}</h2>
                  <div className="ds-text" style={{ marginTop: 14 }}><Inline nodes={c.text} ctx={noopCtx} /></div>
                  {c.remember && <StepRemember tex={c.remember} />}
                  <StepLegend nodes={c.remember ? [...c.text, { t: 'math', v: c.remember }] : c.text} unitId={unitId} />
                  {picture}
                  {/* Инфля вспоминает механику лавки, которой ученик уже пользовался: тема знакома на деле */}
                  {(() => { const cb = callbackFor(c.id, learn); return cb ? <div className="lm-say" data-testid="step-callback" data-callback={cb.id}><Mascot mood="joy" size={38} /><span>{cb.text}</span></div> : null; })()}
                </>
              )}
            </div></div>
            <div className="ln-foot"><div className="ln-inner">
              <Button wide onClick={go}>{last ? (kind === 'summary' ? 'К тесту юнита' : 'Понятно') : 'Дальше'}</Button>
            </div></div>
          </>
        );
      })()}

      {!feed && stage === 'work' && inst && (
        <>
          <div className="ln-body"><div className="ln-inner lesson-surface" ref={shakeRef} key={inst.uid}
            data-testid="ex" data-kind={inst.kind} data-id={inst.id} data-answer={testAnswer(inst)}>
            <div className="ln-kind ds-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* повтор ошибки — одна плашка: у повторённого задания из прошлых уроков «повторение» не дублируем */}
              {kindName}{inst.review && !inst.retry && <span className="ds-badge" data-testid="ex-review-badge" data-past={inst.past || undefined}>повторение{inst.past ? ` · ${placeOf(inst.past).place}` : ''}</span>}
              {inst.retry && <span className="ds-badge ln-retry-badge" data-testid="retry-badge">повтор ошибки</span>}
              {inst.hard && <span className="ds-badge" data-testid="ex-hard">{inst.hard >= 3 ? 'олимпиада' : 'семинар'}</span>}
              {inst.weak && <span className="ds-badge">слабая тема</span>}
              {/* добранное до пяти карточек — не ошибка: так и подписано (жалоба mwydp2wf) */}
              {inst.pad && <span className="ds-badge" data-testid="ex-pad-badge">похожее задание</span>}
              {inst.placeUnit && <span className="ds-badge">{placeOf(inst.placeUnit).place}</span>}
              <span style={{ flex: 1 }} />
              <ReportFlag context={() => exerciseContext(inst, { lesson, resp: respRef.current, correct: answerText(inst), mode: run.mode })} />
            </div>
            {inst.retry && !fb && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 14 }} className="ds-sub" data-testid="ex-retry" data-fresh={inst.fresh || 'same'}>
                <RotateCcw size={16} aria-hidden="true" /> {RETRY_TEXT[inst.fresh] || RETRY_TEXT.same}
              </div>
            )}
            <div className="lesson-enter"><ExerciseView inst={inst} ctx={termCtx} resp={resp} setResp={(v) => { setResp(v); if (fb && fb.empty) setFb(null); }} locked={!!fb && !fb.empty} fb={fb && !fb.empty ? fb : null}
              onSubmit={(v) => doCheck(v)} /></div>
          </div></div>
          <div className={`ln-foot ${fb && !fb.empty ? `fb ${fb.ok ? 'ok' : 'bad'}` : ''}`} data-testid="lesson-foot">
            {fb && !fb.empty ? verdictBar : (
              <div className="ln-inner">
                {fb && fb.empty && <div style={{ fontSize: 14, color: 'var(--ds-bad)', marginBottom: 8 }}>Введите число: например, 25 или −0,5.</div>}
                {!GAME_KINDS.includes(inst.kind) && !SELF_CHECK.includes(inst.kind) && <Button wide disabled={!ready(inst, resp)} onClick={() => doCheck()}>{inst.kind === 'open' ? 'Ответить' : 'Проверить'}</Button>}
                {inst && inst.kind === 'open' && <OpenSkip onSkip={() => doCheck({ skip: true })} />}
              </div>
            )}
          </div>
        </>
      )}

      {feed && stage !== 'done' && cur && (() => {
        const list = stage === 'card' ? cardFor(cur) : null;
        const idx = list ? Math.min(cardIdx, list.length - 1) : 0;
        const liveCard = list ? list[idx] : null;
        const last = !list || idx >= list.length - 1;
        let n = 0;
        const entries = history.map((h) => (h.type === 'msg'
          ? { kind: 'msg', key: h.key, card: h.card, index: (n += 1) }
          : { kind: 'q', key: h.key, node: <FeedAnswer h={h} />, flag: <ReportFlag context={() => exerciseContext(h.inst, { lesson, resp: h.resp, correct: answerText(h.inst) })} /> }));
        if (liveCard) entries.push({ kind: 'msg', key: `m:${cur.uid}:${idx}`, card: liveCard, index: (n += 1), live: true });
        else if (stage === 'work' && inst) {
          entries.push({ kind: 'q', key: `q:${inst.uid}`, live: true, flag: <ReportFlag context={() => exerciseContext(inst, { lesson, resp: respRef.current, correct: answerText(inst) })} />, node: (
            <div className={anim.kind === 'shake' && fb && !fb.ok ? 'ds-shake' : ''} data-testid="ex" data-kind={inst.kind} data-id={inst.id} data-answer={testAnswer(inst)}>
              {inst.retry && !fb && <div className="ds-sub" style={{ fontSize: 14, marginBottom: 6 }} data-testid="ex-retry" data-fresh={inst.fresh || 'same'}><RotateCcw size={15} aria-hidden="true" style={{ verticalAlign: -2 }} /> {RETRY_TEXT[inst.fresh] || RETRY_TEXT.same}</div>}
              <ExerciseView inst={inst} ctx={termCtx} resp={resp} setResp={(v) => { setResp(v); if (fb && fb.empty) setFb(null); }} locked={!!fb && !fb.empty} fb={fb && !fb.empty ? fb : null} onSubmit={(v) => doCheck(v)} />
            </div>
          ) });
        }
        // аудиоурок: текст сообщений перед отвеченным вопросом открыт сам
        const lastQ = entries.map((e, i) => (e.kind === 'q' && !e.live ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
        entries.forEach((e, i) => { if (e.kind === 'msg') e.revealed = i < lastQ || (stage === 'work' && !!fb && !fb.empty && i < entries.length - 1); });
        const feedGo = () => {
          Audio.play('paper');
          setHistory((h) => [...h, { type: 'msg', key: `m:${cur.uid}:${idx}`, card: liveCard }]);
          if (!last) { setCardIdx(cardIdx + 1); return; }
          cardsSeen.current.add(cur.uid); acc.current.itemStart = activeNow(); setCardIdx(0); setStage('work');
        };
        return (
          <>
            <div className="ln-body"><div className="ln-inner">
              <Feed mode={lesson.kind} title={bareTitle(lesson.title)} skipTitle={lesson.title} entries={entries}
                flagFor={(e) => <ReportFlag context={() => stepContext(e.card, lesson, `сообщение ${e.index}`)} />}
                picture={(c) => <CardPicture c={c} />} />
            </div></div>
            <div className={`ln-foot ${fb && !fb.empty ? `fb ${fb.ok ? 'ok' : 'bad'}` : ''}`} data-testid="lesson-foot">
              {!liveCard && fb && !fb.empty ? verdictBar : (
                <div className="ln-inner">
                  {liveCard ? <Button wide onClick={feedGo}>{lesson.kind === 'listen' ? 'К вопросу' : 'Дальше'}</Button>
                    : <>
                      {fb && fb.empty && <div style={{ fontSize: 14, color: 'var(--ds-bad)', marginBottom: 8 }}>Введите число: например, 25 или −0,5.</div>}
                      {inst && !GAME_KINDS.includes(inst.kind) && !SELF_CHECK.includes(inst.kind) && <Button wide disabled={!ready(inst, resp)} onClick={() => doCheck()}>{inst.kind === 'open' ? 'Ответить' : 'Проверить'}</Button>}
                {inst && inst.kind === 'open' && <OpenSkip onSkip={() => doCheck({ skip: true })} />}
                    </>}
                </div>
              )}
            </div>
          </>
        );
      })()}

      {term && stage === 'work' && (
        <div className="ln-term-sheet ds-rise" role="dialog" aria-label={`Термин: ${termTitle(term)}`} data-testid="term-sheet">
          <div className="ln-inner">
            <div className="ds-eyebrow">{isWorldTerm(term) ? 'Мир Инфляции' : 'Словарь'}</div>
            <div className="ds-h2" style={{ marginTop: 2 }}>{termTitle(term)}</div>
            <div className="ds-text" style={{ fontSize: 15.5, margin: '8px 0 14px' }}>{termText(term)}</div>
            {termFormula(term) && <div className="ln-key-tex" style={{ margin: '-4px 0 14px' }} data-testid="term-formula"><Inline nodes={[{ t: 'math', v: termFormula(term) }]} ctx={noopCtx} /></div>}
            <Button variant="secondary" wide onClick={() => setTerm(null)} autoFocus>Понятно</Button>
          </div>
        </div>
      )}

      {stage === 'done' && result && result.tryOn && (
        <div className="ln-body"><div className="ln-inner lesson-surface lesson-enter" data-testid="try-result">
          <Card style={{ padding: 0, overflow: 'hidden', textAlign: 'center', position: 'relative' }}>
            <Guilloche height={22} />
            <div style={{ padding: '14px 16px 18px' }}>
              <div className="ds-eyebrow">Примерка · ничего не покупает и не засчитывается</div>
              <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 4px' }}>
                <Rosette size={120} opacity={0.5}><Mascot mood="party" size={64} /></Rosette>
              </div>
              <h2 className="ds-h1" data-testid="try-title">Так выглядит урок в теме «{skin ? skin.title : ''}»</h2>
              <p className="ds-sub" style={{ margin: '6px 0 14px' }}>Верно с первого раза: {result.firstOk} из {total}. В уроках с этой темой — тот же фон, кнопки и отклик на ответ.</p>
              <Button wide onClick={() => { Audio.play('paper'); onClose(); }} data-testid="try-close">Вернуться в лавку</Button>
            </div>
          </Card>
        </div></div>
      )}
      {stage === 'done' && result && !result.tryOn && (
        <div className="ln-body"><div className="ln-inner lesson-surface lesson-enter" data-testid="lesson-result">
          {(run.mode !== 'check' || result.pass) && coinsLive && <CoinShower seed={result.xp + 1} />}
          {/* итоги — как сертификат: гильош по краям, розетка-печать с Инфлей */}
          <Card style={{ padding: 0, overflow: 'hidden', textAlign: 'center', position: 'relative' }}>
            <span style={{ position: 'absolute', top: 30, right: 14 }}>
              <ReportFlag context={() => ({ screen: 'result', mode: run.mode, lesson: lesson ? lesson.id : '', unit: unitId || '', answer: `точность ${Math.round(result.accuracy)}%, ошибок ${result.mistakes}, опыт ${result.xp}` })} />
            </span>
            <Guilloche height={22} />
            <div style={{ padding: '14px 16px 18px' }}>
              <div className="ds-eyebrow">{lesson ? `${placeOf(unitId).place} · ${LESSON_KIND[lesson.kind]}` : title}</div>
              <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 4px' }}>
                <Rosette size={128} opacity={0.5}><Mascot mood={run.mode === 'check' && !result.pass ? 'cheer' : result.accuracy >= 60 ? 'party' : 'cheer'} size={70} /></Rosette>
              </div>
              <h2 className="ds-h1" data-testid="result-title">{run.mode === 'level' ? (result.pass ? 'Уровень подтверждён' : 'Уровень пройден') : run.mode === 'check' ? (result.pass ? 'Проверка сдана' : 'Проверка пока не сдана') : run.mode === 'practice' ? 'Практика окончена' : run.mode === 'fix' ? 'Ошибки разобраны — Путь открыт' : run.mode === 'placement' ? 'Тест пройден' : 'Урок пройден'}</h2>
              {run.mode !== 'placement' && (
                <div className="ds-h3" style={{ color: 'var(--u-ink)', marginTop: 4 }} data-testid="result-say">
                  {pickPhrase(endKind({ mistakes: result.mistakes, accuracy: result.accuracy, failedCheck: run.mode === 'check' && !result.pass }), new Set())}
                </div>
              )}
              <div className="ds-sub" style={{ fontSize: 15.5, margin: '6px 0 16px' }} data-testid="result-text">
                {run.mode === 'placement' ? (result.opened.length
                  ? `Открыто сразу: ${result.opened.map((u) => `«${placeOf(u).place}»`).join(', ')}. ${result.opened.length >= UNITS.filter((u) => u.lessons.length).length ? 'Пройденные уроки можно взять на алмазном уровне.' : 'Путь продолжится со следующего места.'}`
                  : 'Начнём с самого начала — так надёжнее. Первые уроки короткие.')
                  : run.mode === 'level' ? (result.pass ? `Верно ${Math.round((result.accuracy * total) / 100)} из ${total} — уровень «${LEVEL_BY_ID[run.levelId].title}» подтверждён. ${nextLevelText(run.levelId)}`
                    : `Верно ${Math.round((result.accuracy * total) / 100)} из ${total}. Для подтверждения — от ${LEVEL_REVIEW_OK}%: ошибки ждут в «Повторить ошибки», а повторение можно пройти снова. ${nextLevelText(run.levelId)}`)
                  : run.mode === 'check' && run.levelId ? (result.pass ? `${nextLevelText(run.levelId)} Уроки пройденного уровня тоже открыты.` : `Ошибок с первой попытки: ${result.mistakes}. Для зачёта — не больше ${plan.passMistakes}. Уроки уровня никуда не делись.`)
                  : run.mode === 'check' && run.review ? (result.pass ? 'Юнит не забыт: знания на месте.' : `Ошибок с первой попытки: ${result.mistakes}, для зачёта — не больше ${plan.passMistakes}. Стоит повторить уроки юнита — они открыты.`)
                  : run.mode === 'check' ? (result.pass ? 'Уроки юнита открыты — можно идти дальше.' : `Ошибок с первой попытки: ${result.mistakes}. Для зачёта — не больше ${plan.passMistakes}. Уроки юнита никуда не делись.`)
                  : lesson && lesson.kind === 'summary' ? `Тест юнита: верно ${Math.round((result.accuracy * total) / 100)} из ${total}. «${placeOf(unitId).place}» пройден.`
                    : lesson && lesson.kind === 'game' ? gameResultText(result)
                      : result.mistakes === 0 ? 'Все ответы — с первой попытки.' : `Ошибок с первой попытки: ${result.mistakes}.`}
                {diamond && <div style={{ marginTop: 6, color: 'var(--u-ink)', fontWeight: 700 }} data-testid="result-diamond">
                  {result.accuracy >= DIAMOND_ACCURACY ? '◆ Алмазный уровень взят' : `◆ Для алмаза нужно от ${DIAMOND_ACCURACY}% верных`}
                </div>}
              </div>
              {result.streakUp > 0 && <StreakBurst days={result.streakUp} />}
              <div className="ln-tickets">
                <div data-testid="result-xp" data-bonus={result.bonus || 0}><div className="ds-eyebrow" style={{ fontSize: 12 }}>Опыт{result.boosted ? ' ×2' : ''}</div><div className="v"><CountUp value={result.xp} prefix="+" /></div>
                  {result.bonus > 0 && <div className="ln-xp-bonus" data-testid="result-xp-bonus" title={`+${result.bonus} ${result.game ? 'за игру и верные ответы подряд' : 'за верные ответы подряд'}`}><Zap size={15} strokeWidth={2.4} aria-hidden="true" />+{result.bonus}</div>}</div>
                <div data-testid="result-acc"><div className="ds-eyebrow" style={{ fontSize: 12 }}>Точность</div><div className="v">{Math.round(result.accuracy)}%</div></div>
                <div data-testid="result-time"><div className="ds-eyebrow" style={{ fontSize: 12 }}>Время</div><div className="v">{mmss(result.ms)}</div></div>
              </div>
              {/* в цель дня идёт то же время (creditedSeconds); если меньше — говорим сколько и почему, а не молча (пункт владельца 22.11, п. 2) */}
              {run.mode !== 'placement' && Math.floor(result.credit / 60) < Math.floor(result.ms / 60000) && (
                <div className="ds-sub" style={{ textAlign: 'center', fontSize: 13, marginTop: 6 }} data-testid="result-credit">
                  В цель дня — {Math.floor(result.credit / 60)} мин: {result.ms / 1000 > LESSON_SECONDS_CAP ? 'за один урок засчитывается не больше часа' : 'урок начался вчера, сегодня засчитано время после полуночи'}.
                </div>
              )}
              {/* пояснение к молнии — под плитками, а не в плитке: на узком телефоне оно растягивало все три */}
              {result.bonus > 0 && <div className="ln-xp-note" data-testid="result-xp-note"><Zap size={15} strokeWidth={2.4} aria-hidden="true" />+{result.bonus} опыта — {result.game ? 'за игру и верные ответы подряд' : 'за верные ответы подряд'}</div>}
              <GainsList coins={result.coins} gains={result.gains} label={run.mode === 'level' ? 'За большое повторение' : 'За урок'} />
              {/* монеты за урок и печати — только за честную работу (docs/mechanics.md, «Награды за урок») */}
              {result.unfair && (
                <div className="ln-unfair" data-testid="result-unfair" data-why={result.unfair} role="note">
                  <b>Пройдите работу над ошибками.</b>{' '}
                  {result.unfair === 'accuracy' ? 'С первой попытки верно меньше 60% ответов' : 'Ответы даны слишком быстро, чтобы успеть прочитать вопросы'}
                  {' '}— монеты «За урок» и печати за такой урок не выдаются. Урок засчитан, Путь открыт дальше; повторите его спокойно — и монеты ваши.
                </div>
              )}
              {lesson && run.mode === 'lesson' && !replay && partsOfLesson(lesson.id).length > 0 && (
                <div className="ds-sub" style={{ fontSize: 14.5, marginTop: 10 }} data-testid="result-model">
                  В модель рынка добавлено: {partsOfLesson(lesson.id).map((p) => `«${p.title}»`).join(', ')}. Покрутить её можно на Пути, под юнитом.
                </div>
              )}
              {replay && !diamond && <div className="ds-faint" style={{ fontSize: 13.5, marginTop: 12 }}>Урок уже был пройден: за простой повтор — немного опыта и монет. На алмазном уровне задачи сложнее, а награда больше.</div>}
            </div>
            <Guilloche height={22} />
          </Card>
          {guest && <GuestSave learn={learn} afterLesson />}
          {result.raceFriends && !raceDone && <RaceOffer friends={result.raceFriends} onDone={() => setRaceDone(true)} />}
          <div style={{ display: 'grid', gap: 6, marginTop: 16 }}>
            <Button wide data-nav="back" onClick={onClose}>Дальше</Button>
            {lesson && (
              <Button variant="ghost" wide icon={BookOpenText} data-testid="result-theory" data-nav-target={`book:chapter:${lesson.unitId}`}
                onClick={() => onOpenBook({ kind: 'chapter', id: lesson.unitId, anchor: lesson.section })}>Подробнее в учебнике</Button>
            )}
          </div>
        </div></div>
      )}
      {/* черновик — последним: холст всё равно под уроком, а панель в порядке Tab — после кнопок урока */}
      {sketch && <Sketch />}
      {sketch && antistress && <Antistress paused={!!hidden} />}
    </DsRoot>
  );
}
// контекст шага урока или сообщения ленты для «Сообщить об ошибке»
const stepContext = (card, lesson, where) => ({
  screen: 'step', lesson: lesson ? lesson.id : '', unit: lesson ? lesson.unitId : '', kind: lesson ? lesson.kind : '',
  step: `${where}${card && card.id ? ` · ${card.id}` : ''}${card && card.title ? ` · ${card.title}` : ''}`, prompt: flatText(card && card.text).slice(0, 1500),
});
/* Отвеченный вопрос в ленте (история, архив эфира) — как реплика в переписке: условие мелко, ответ
   ученика — пузырём справа, с галочкой или крестиком, а если неверно — под ним верный. Без печатей
   «Верно. Звенит как надо»: в разговоре героев штамп выглядел чужеродно. Варианты, которые не
   выбраны, в ленте не нужны — лента остаётся читаемой историей. */
function answerOf(inst, resp) {
  if (resp && resp.skip) return null;
  switch (inst.kind) {
    case 'choice': case 'gap': case 'shift': {
      const o = (inst.options || []).find((x) => x.key === resp);
      return o ? <Inline nodes={o.text} ctx={noopCtx} /> : null;
    }
    case 'tf': return resp === true || resp === 'true' ? 'Верно' : resp === false || resp === 'false' ? 'Неверно' : null;
    case 'calc': return resp ? `${String(resp).replace('-', '−')}${inst.unit ? ` ${unitFor(inst, resp)}` : ''}` : null;
    case 'data': return inst.ask === 'choice' ? answerOf({ ...inst, kind: 'choice' }, resp) : inst.ask === 'number' ? answerOf({ ...inst, kind: 'calc' }, resp)
      : resp ? itemText(inst.data, resp, inst.vunit) : null;
    case 'open': return String(resp || '').trim() || null;
    case 'report': { const m = (inst.rows || []).filter((r) => resp && resp[r.key]); return m.length ? `ошибки: ${m.map((r) => r.raw).join(', ')}` : null; }
    case 'domino': {
      const falls = resp && resp.falls ? resp.falls.length : 0;
      return resp && resp.done ? `цепочка собрана${falls ? `, домино падало ${falls} ${falls % 10 === 1 && falls % 100 !== 11 ? 'раз' : 'раза'}` : ''}` : null;
    }
    default: return null;
  }
}
function FeedAnswer({ h }) {
  const { inst, resp, fb } = h;
  const skipped = !!(resp && resp.skip);
  const mine = answerOf(inst, resp);
  const tone = skipped ? 'skip' : fb.ok ? 'ok' : 'bad';
  const who = skipped ? 'Вопрос пропущен' : inst.kind === 'open' ? 'Ваш ответ' : fb.partial ? 'Ваш ответ · собрано' : fb.ok ? 'Ваш ответ · верно' : 'Ваш ответ · не совсем';
  return (
    <div className="fd-qa" data-kind={inst.kind}>
      <div className="fd-qa-q tb-body"><Blocks blocks={inst.prompt} ctx={noopCtx} /></div>
      <div className={`fd-qa-a ${tone}`} data-ok={String(fb.ok)} data-testid="feed-answer">
        <span className="fd-qa-ic" aria-hidden="true">{skipped ? <SkipForward size={13} /> : fb.ok ? <Check size={15} strokeWidth={3} /> : <X size={15} strokeWidth={3} />}</span>
        <span className="fd-qa-txt">
          <span className="fd-qa-who">{who}</span>
          {skipped ? 'Можно вернуться к нему, пройдя урок ещё раз.' : mine || (fb.ok ? answerText(inst) : 'не совпал с верным')}
        </span>
      </div>
      {!fb.ok && <div className="fd-qa-right">Правильно: <b>{answerText(inst)}</b></div>}
    </div>
  );
}
/* Разбор по шагам — на уровне «по шагам» (точность ниже 60%): решение открывается по одному
   шагу, чтобы каждый можно было осмыслить. */
function StepsExplain({ blocks }) {
  const [n, setN] = useState(1);
  return (
    <div style={{ marginTop: 8 }} data-testid="steps" data-shown={n}>
      {blocks.slice(0, n).map((b, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          <span className="ds-num" style={{ fontWeight: 700, fontSize: 13, minWidth: 54 }}>Шаг {i + 1}</span>
          <div className="tb-body" style={{ fontSize: 15, color: 'inherit', flex: 1 }}><Blocks blocks={[b]} ctx={noopCtx} /></div>
        </div>
      ))}
      {n < blocks.length && <Button small variant="secondary" style={{ marginTop: 8 }} data-testid="steps-next" onClick={() => { Audio.play('paper'); setN(n + 1); }}>Следующий шаг</Button>}
    </div>
  );
}
/* Обозначения под шагом с формулами: каждая буква — что она значит (src/textbook/symbols.js).
   Шаг «В формуле Q_D = 100 − 2P …» — и под ним «Q_D — объём спроса…; P — цена…». */
const mathIn = (nodes, out = []) => { (nodes || []).forEach((n) => { if (n.t === 'math') out.push(n.v); else if (n.c) mathIn(n.c, out); }); return out; };
// серия на итогах урока: огонёк вспыхивает, счётчик дней перещёлкивается с прошлого на сегодняшний
// формула шага, по которой считают упражнения после него, — с пометкой «Запомнить», как в главе
function StepRemember({ tex }) {
  return (
    <div className="ln-key" data-testid="step-remember">
      <div className="ds-eyebrow" style={{ fontSize: 12 }}>Запомнить</div>
      <div className="ln-key-tex"><Inline nodes={[{ t: 'math', v: tex }]} ctx={noopCtx} /></div>
    </div>
  );
}
function StepLegend({ nodes, unitId }) {
  const list = symbolsOf(mathIn(nodes), unitId);
  if (!list.length) return null;
  return (
    <div className="ln-legend" data-testid="step-legend">
      <div className="ds-eyebrow" style={{ fontSize: 12, marginBottom: 2 }}>Обозначения</div>
      {list.map((x) => <div key={x.key}><Inline nodes={[{ t: 'math', v: x.key }]} ctx={noopCtx} /> — {inCrowns(x.text)}</div>)}
    </div>
  );
}

export default Runner;
