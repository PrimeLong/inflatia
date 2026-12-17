/* «СПРОСИТЬ ИНФЛЮ» — разговор с помощником в уроке (пункты владельца 29.11: «в уроке в любой момент спросить у нейросети;
   если спросил до ответа — меньше наград, если после — нормально»; «не надо отдельную кнопку — там уже есть Инфля: нажимаешь
   на неё, и открывается; не нужно писать текст»; «сделай реально современный классный дизайн»).

   Вход — касание Инфли в шапке урока (src/learn-lesson.jsx). Разговор — тёмная карточка «ночной купюры» (эспрессо, золото,
   тонкий гильош водяным знаком): она вырастает из самой Инфли, как приложение из значка на телефоне, а монетка
   перелетает в её угол; закрыли — карточка сворачивается обратно в Инфлю.
   Пустой разговор — четыре готовых вопроса строками, как в палитре команд (01–04). Дальше — без «пузырей»: вопрос —
   тусклой строкой с «›», ответ — чистым текстом, слова приходят потоком, каждое проявляется из размытия, в конце
   мигает золотая каретка. Пока Инфля думает, по краю карточки бежит золотой отблеск, по краям экрана дышит тёплое
   свечение, над гильошем проходит блик, а в строке ожидания крутится монетка и сменяются её занятия.

   До ответа помощник ответ не называет (сервер, api/_lib/ask-prompt.js), а урок засчитывает задание «с подсказкой» —
   об этом метка «подсказка» в шапке; урок помечает подсказку на первом отправленном вопросе (onAsked). После ответа — свободно.

   Разговор о задании хранится, пока открыто приложение (ключ — карточка урока): закрыли и открыли — реплики на месте.
   Сервер: api/ask.js. Отдельный ленивый файл: до первого касания Инфли не грузится. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, ArrowUp, ArrowUpRight, Lightbulb, RotateCcw, Check, CornerDownRight, Volume2, Square, Sparkles, Copy } from 'lucide-react';
import { Tex } from './tex.jsx';
import { Mascot } from './mascot.jsx';
import { loadAccount } from './account.jsx';
import { Audio } from './MacroSimulator.jsx';
import { useReducedMotion, useMedia } from './ds-art.jsx';
import { VoiceButton, LiveText, appendSpoken } from './voice-input.jsx';

const THREADS = new Map();
const MAX_Q = 500;
export const ASK_CHIPS = {
  before: ['Не понимаю условие', 'С чего начать?', 'Объясни термин из задания', 'Пример из жизни'],
  after: ['Почему так?', 'Объясни проще', 'Пример из жизни', 'А если бы условие было другим?'],
  // учебник и книги: выделенный фрагмент (пункт владельца 29.11, п. 11)
  book: ['Объясни проще', 'Пример из жизни', 'Зачем это нужно?', 'Как это посчитать?'],
  // разговор с автором цитаты (п. 3)
  persona: ['Что вы имели в виду?', 'С кем вы спорили?', 'Как бы вы объяснили это сегодня?', 'Были ли вы правы?'],
};
const wrong = (ok) => (ok === false ? 'Почему мой ответ не подошёл?' : 'Почему так?');
/* где карточка (пункт владельца 29.11: «чтобы менюшку можно было двигать, растягивать»). ПК — место и размер, которые
   ученик выбрал, помнятся на устройстве (ems-ask-geo); двойное касание шапки — обратно на место справа. Телефон — высота
   шторки до закрытия приложения */
const GEO_KEY = 'ems-ask-geo';
const MIN_W = 320; const MIN_H = 300;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const fitGeo = (g, vw = window.innerWidth, vh = window.innerHeight) => {
  const w = clamp(g.w, MIN_W, vw - 16); const h = clamp(g.h, MIN_H, vh - 16);
  return { w: Math.round(w), h: Math.round(h), x: Math.round(clamp(g.x, 8, vw - w - 8)), y: Math.round(clamp(g.y, 8, vh - h - 8)) };
};
const loadGeo = () => {
  try { const g = JSON.parse(localStorage.getItem(GEO_KEY) || 'null'); return g && ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(g[k])) ? fitGeo(g) : null; } catch { return null; }
};
const saveGeo = (g) => { try { if (g) localStorage.setItem(GEO_KEY, JSON.stringify(g)); else localStorage.removeItem(GEO_KEY); } catch { /* приватный режим */ } };
// растянуть за край или угол dir (n, s, e, w и их сочетания) на dx, dy от прямоугольника r
export const sizeGeo = (r, dir, dx, dy, vw, vh) => {
  let x = r.left; let y = r.top; let w = r.width; let h = r.height;
  if (dir.includes('e')) w += dx;
  if (dir.includes('s')) h += dy;
  if (dir.includes('w')) { w -= dx; x += dx; }
  if (dir.includes('n')) { h -= dy; y += dy; }
  if (w < MIN_W) { if (dir.includes('w')) x -= MIN_W - w; w = MIN_W; }
  if (h < MIN_H) { if (dir.includes('n')) y -= MIN_H - h; h = MIN_H; }
  return fitGeo({ x, y, w, h }, vw, vh);
};
let SHEET_H = null;
const RZ = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

// чем занята Инфля, пока думает: сменяются раз в 2 с
const BUSY = ['Думает', 'Листает учебник', 'Считает на полях', 'Взвешивает варианты', 'Ищет пример из жизни', 'Подбирает слова'];

const CSS = `
  .ak { position: fixed; inset: 0; z-index: 340; pointer-events: none;
    --ak-tint: 245, 236, 221; --ak-gold-rgb: 232, 188, 85; --ak-gold-hi: #FFE7A6; --ak-on-gold: #3A2806; --ak-radius: 28px;
    --ak-bg: #1C1814; --ak-rim: #3A3128; --ak-ink: #F5ECDD; --ak-ink2: rgba(var(--ak-tint), .66); --ak-ink3: rgba(var(--ak-tint), .42);
    --ak-line: rgba(var(--ak-tint), .09); --ak-hover: rgba(var(--ak-tint), .05); --ak-gold: #E8BC55; --ak-gold2: #B8862A; }
  /* разговор — в теме урока (пункт владельца 30.11, п. 5: «сделай нейросеть под стили уроков»): у каждой темы из лавки свои
     фон, кромка, текст, акцент вместо золота и скругление; «Биржа» и «Чертёж» — моноширинный шрифт, «Чертёж» — пунктирная кромка */
  [data-skin="exchange"] .ak { --ak-tint: 215, 245, 230; --ak-gold-rgb: 25, 195, 125; --ak-gold: #19C37D; --ak-gold2: #0F8A57; --ak-gold-hi: #7DF0BF; --ak-on-gold: #04140C;
    --ak-bg: #07150F; --ak-rim: #1E5A3E; --ak-ink: #D7F5E6; --ak-radius: 10px; }
  [data-skin="blueprint"] .ak { --ak-tint: 234, 244, 255; --ak-gold-rgb: 255, 209, 102; --ak-gold: #FFD166; --ak-gold2: #E0A93A; --ak-gold-hi: #FFE6A8; --ak-on-gold: #0E3A66;
    --ak-bg: #0F3A64; --ak-rim: rgba(234, 244, 255, .55); --ak-ink: #EAF4FF; --ak-radius: 6px; }
  [data-skin="aurora"] .ak { --ak-tint: 226, 234, 255; --ak-gold-rgb: 43, 227, 160; --ak-gold: #2BE3A0; --ak-gold2: #22C1E8; --ak-gold-hi: #9BF5D4; --ak-on-gold: #0B1035;
    --ak-bg: #0D1438; --ak-rim: rgba(140, 200, 255, .28); --ak-ink: #EAF0FF; --ak-radius: 26px; }
  [data-skin="mint"] .ak { --ak-tint: 42, 33, 18; --ak-gold-rgb: 154, 116, 19; --ak-gold: #9A7413; --ak-gold2: #C99417; --ak-gold-hi: #7A5A0A; --ak-on-gold: #FFFBF0;
    --ak-bg: #FFFBF0; --ak-rim: #D9C48F; --ak-ink: #2A2112; --ak-radius: 16px; }
  [data-skin="mint"] .ak .ak-back { background: rgba(90, 70, 20, .18); }
  :is([data-skin="exchange"], [data-skin="blueprint"]) .ak :is(.ak-name, .ak-ctx, .ak-tag, .ak-sug b, .ak-quota) { font-family: var(--ds-mono); }
  [data-skin="blueprint"] .ak .ak-face { box-shadow: inset 0 0 0 1px rgba(234, 244, 255, .35); background-image: linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px); background-size: 20px 20px; }
  [data-skin="blueprint"] .ak .ak-form { border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(234, 244, 255, .45); border: 1px dashed rgba(234, 244, 255, .25); }
  [data-skin="exchange"] .ak .ak-face { background-image: linear-gradient(rgba(25,195,125,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(25,195,125,.06) 1px, transparent 1px);
    background-size: 100% 28px, 28px 100%; }
  [data-skin="exchange"] .ak .ak-form { border-radius: 8px; }
  [data-skin="aurora"] .ak .ak-face { background: linear-gradient(180deg, #0B1235, #160F45); }
  [data-skin="mint"] .ak .ak-face { background: radial-gradient(90% 70% at 80% 10%, #FFF4D6, #FFFBF0 60%); }
  [data-skin="mint"] .ak .ak-card { box-shadow: 0 30px 80px -30px rgba(90, 60, 0, .45), 0 2px 8px rgba(90, 60, 0, .15); }
  .ak-back { position: absolute; inset: 0; pointer-events: auto; background: rgba(30, 20, 8, .30); }
  /* тёплое свечение по краям экрана, пока Инфля думает (только прозрачность — дёшево) */
  .ak-aura { position: absolute; inset: 0; opacity: 0; transition: opacity .7s ease;
    box-shadow: inset 0 0 0 1.5px rgba(var(--ak-gold-rgb), .5), inset 0 0 34px 2px rgba(var(--ak-gold-rgb), .42), inset 0 0 120px 6px rgba(255, 140, 96, .22); }
  .ak.thinking .ak-aura { opacity: 1; animation: ak-breathe 2.6s ease-in-out infinite; }
  @keyframes ak-breathe { 50% { opacity: .5; } }

  .ak-card { position: absolute; left: 8px; right: 8px; bottom: calc(8px + env(safe-area-inset-bottom)); max-height: min(80vh, 680px); display: flex; flex-direction: column;
    pointer-events: auto; isolation: isolate; overflow: hidden; overflow: clip; border-radius: var(--ak-radius); color: var(--ak-ink); background: var(--ak-rim);
    box-shadow: 0 30px 80px -24px rgba(18, 10, 2, .6), 0 2px 8px rgba(18, 10, 2, .25); font-family: var(--ds-sans); }
  .ak-card.enter { animation: ak-up .4s cubic-bezier(.2, .9, .25, 1); }
  @keyframes ak-up { from { transform: translateY(30px) scale(.98); opacity: 0; } }
  @media (min-width: 1024px) {
    .ak-back { display: none; }
    /* на ПК — по размеру разговора, справа сверху; растёт вниз, пока не займёт экран */
    .ak-card { left: auto; right: 18px; top: 18px; bottom: auto; width: 400px; max-height: calc(100dvh - 36px); }
  }
  /* оболочка, которая растёт из Инфли (полёт — WAAPI в morph) */
  .ak-shell { position: fixed; z-index: 1; pointer-events: none; opacity: 0; background: var(--ak-bg); box-shadow: inset 0 0 0 1px var(--ak-rim), 0 20px 60px -20px rgba(18, 10, 2, .6); }
  .ak-coin-fly { position: fixed; z-index: 3; pointer-events: none; display: grid; place-items: center; opacity: 0; }

  /* украшения — в своём слое с обрезкой: огромный конус кромки не должен делать карточку прокручиваемой */
  .ak-deco { position: absolute; inset: 0; z-index: -1; overflow: hidden; border-radius: inherit; pointer-events: none; }
  /* кромка: под лицом карточки — вращающийся конус; видна 1,5 px по краю, золотом — пока Инфля думает */
  .ak-edge { position: absolute; left: 50%; top: 50%; width: 1500px; height: 1500px; margin: -750px 0 0 -750px; z-index: -3; pointer-events: none; opacity: 0; transition: opacity .5s;
    background: conic-gradient(from 0deg, transparent 0 55%, var(--ak-gold2) 64%, var(--ak-gold-hi) 72%, var(--ak-gold) 78%, transparent 88%); will-change: transform; }
  .ak-card.thinking .ak-edge { opacity: 1; animation: ak-turn 2s linear infinite; }
  .ak-face { position: absolute; inset: 1px; z-index: -2; border-radius: calc(var(--ak-radius) - 1px); background: var(--ak-bg); overflow: hidden; }
  .ak-card.thinking .ak-face { inset: 1.5px; border-radius: calc(var(--ak-radius) - 1.5px); }
  .ak-guil { position: absolute; right: -230px; top: -260px; width: 560px; height: 560px; color: var(--ak-gold); opacity: .055; animation: ak-turn 180s linear infinite; will-change: transform; }
  .ak-guil.low { right: auto; top: auto; left: -300px; bottom: -330px; opacity: .05; animation-direction: reverse; animation-duration: 240s; }
  .ak-holo { position: absolute; top: -20%; bottom: -20%; left: 0; width: 60%; opacity: 0; transition: opacity .5s; will-change: transform;
    background: linear-gradient(105deg, transparent 0 25%, rgba(var(--ak-gold-rgb), .10) 42%, rgba(255, 170, 140, .08) 52%, rgba(255, 225, 150, .10) 60%, transparent 78% 100%); }
  .ak-card.thinking .ak-holo { opacity: 1; animation: ak-holo 2.4s cubic-bezier(.45, 0, .35, 1) infinite; }
  @keyframes ak-holo { from { transform: translateX(-120%) skewX(-8deg); } to { transform: translateX(270%) skewX(-8deg); } }
  @keyframes ak-turn { to { transform: rotate(360deg); } }
  /* двигать и растягивать: шапка — ручка (на телефоне тянет высоту, вниз до конца — закрыть), на ПК по краям и углам — размер */
  .ak-head { cursor: grab; touch-action: none; -webkit-user-select: none; user-select: none; }
  .ak-head button { cursor: pointer; }
  .ak-card.dragging .ak-head { cursor: grabbing; }
  .ak-card.dragging, .ak-card.sizing { -webkit-user-select: none; user-select: none; }
  .ak-card.dragging { box-shadow: 0 40px 100px -24px rgba(18, 10, 2, .7), 0 2px 8px rgba(18, 10, 2, .25); }
  .ak-grab { display: block; width: 40px; height: 4px; margin: 8px auto -6px; border-radius: 2px; background: rgba(var(--ak-tint), .22); flex: none; touch-action: none; cursor: grab; }
  .ak-rz { display: none; position: absolute; z-index: 6; touch-action: none; }
  @media (min-width: 1024px) {
    .ak-grab { display: none; }
    .ak-rz { display: block; }
    .ak-rz[data-dir="n"], .ak-rz[data-dir="s"] { left: 16px; right: 16px; height: 8px; cursor: ns-resize; }
    .ak-rz[data-dir="n"] { top: 0; } .ak-rz[data-dir="s"] { bottom: 0; }
    .ak-rz[data-dir="e"], .ak-rz[data-dir="w"] { top: 16px; bottom: 16px; width: 8px; cursor: ew-resize; }
    .ak-rz[data-dir="e"] { right: 0; } .ak-rz[data-dir="w"] { left: 0; }
    .ak-rz[data-dir="ne"], .ak-rz[data-dir="nw"], .ak-rz[data-dir="se"], .ak-rz[data-dir="sw"] { width: 18px; height: 18px; }
    .ak-rz[data-dir="nw"] { left: 0; top: 0; cursor: nwse-resize; } .ak-rz[data-dir="se"] { right: 0; bottom: 0; cursor: nwse-resize; }
    .ak-rz[data-dir="ne"] { right: 0; top: 0; cursor: nesw-resize; } .ak-rz[data-dir="sw"] { left: 0; bottom: 0; cursor: nesw-resize; }
    /* уголок-подсказка: здесь тянется */
    .ak-rz[data-dir="se"]::after { content: ''; position: absolute; right: 7px; bottom: 7px; width: 8px; height: 8px; opacity: .35; transition: opacity .2s;
      background: linear-gradient(135deg, transparent 0 45%, var(--ak-ink2) 45% 52%, transparent 52% 70%, var(--ak-ink2) 70% 77%, transparent 77%); }
    .ak-card:hover .ak-rz[data-dir="se"]::after { opacity: .7; }
  }

  .ak-head { display: flex; align-items: center; gap: 10px; padding: 14px 14px 8px 16px; flex: none; }
  .ak-ava { width: 36px; height: 40px; display: grid; place-items: center; flex: none; }
  .ak-card.thinking .ak-ava > span { animation: ak-wobble 1.2s ease-in-out infinite; }
  @keyframes ak-wobble { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg) translateY(-2px); } }
  .ak-name { font: 700 16px/1.2 var(--ds-sans); letter-spacing: .01em; }
  .ak-tag { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 10px 0 8px; border-radius: 999px; font: 700 12px/1 var(--ds-sans); letter-spacing: .02em;
    color: var(--ak-gold); background: rgba(var(--ak-gold-rgb), .13); box-shadow: inset 0 0 0 1px rgba(var(--ak-gold-rgb), .22); }
  .ak-tag.after { color: var(--ak-ink2); background: rgba(var(--ak-tint), .07); box-shadow: inset 0 0 0 1px var(--ak-line); }
  .ak-sp { flex: 1; }
  .ak-left { font: 500 12px/1 var(--ds-mono); color: var(--ak-ink3); font-variant-numeric: tabular-nums; }
  .ak-x { width: 34px; height: 34px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer; flex: none; color: var(--ak-ink2); background: rgba(var(--ak-tint), .07); transition: background-color .15s, color .15s; }
  @media (hover: hover) { .ak-x:hover { background: rgba(var(--ak-tint), .13); color: var(--ak-ink); } }
  .ak :focus-visible { outline: 2px solid var(--ak-gold); outline-offset: 2px; }

  .ak-formula { display: inline-block; max-inline-size: 100%; vertical-align: baseline; line-height: 1.65; }
  .ak-formula[data-wide] { overflow-x: auto; padding-block: .24em; vertical-align: middle; scrollbar-width: thin; }
  .ak-formula .katex { font-size: 1.1em; }
  .ak-sources { display: grid; gap: 6px; margin-block: 8px 4px; }
  .ak-sources details { border: 1px solid var(--ak-line); padding: 8px 10px; border-radius: 10px; }
  .ak-sources summary { cursor: pointer; color: var(--ak-gold-hi); font-size: 13px; }
  .ak-sources p { font-size: 13px; margin-block: 8px; }
  .ak-sources a { color: var(--ak-gold-hi); font-size: 13px; text-underline-offset: 3px; }
  .ak-log { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 16px 10px; display: flex; flex-direction: column; scrollbar-width: thin; scrollbar-color: var(--ak-line) transparent; }
  .ak-ctx { display: flex; align-items: center; gap: 6px; min-width: 0; margin: 2px 0 12px; font: 12px/1.4 var(--ds-mono); color: var(--ak-ink3); }
  .ak-ctx span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .ak-ctx svg { flex: none; color: var(--ak-gold2); }
  /* готовые вопросы — строками, как в палитре команд */
  .ak-sugs { display: flex; flex-direction: column; margin: 0 -8px; }
  .ak-sug { display: flex; align-items: center; gap: 14px; min-height: 54px; padding: 0 10px; border: 0; border-radius: 14px; background: none; color: var(--ak-ink); cursor: pointer; text-align: left;
    font: 600 16px/1.3 var(--ds-sans); transition: background-color .15s; position: relative; animation: ak-row .42s cubic-bezier(.2, .9, .25, 1) both; }
  .ak-sug + .ak-sug::before { content: ''; position: absolute; left: 10px; right: 10px; top: 0; height: 1px; background: var(--ak-line); }
  .ak-sug:focus-visible { background: var(--ak-hover); }
  @media (hover: hover) { .ak-sug:hover:not(:disabled) { background: var(--ak-hover); } .ak-sug:hover + .ak-sug::before, .ak-sug:hover::before { opacity: 0; } }
  .ak-sug b { font: 500 12px/1 var(--ds-mono); color: var(--ak-gold); opacity: .8; width: 18px; flex: none; }
  .ak-sug span { flex: 1; }
  .ak-sug svg { flex: none; color: var(--ak-ink3); transition: transform .2s, color .2s; }
  @media (hover: hover) { .ak-sug:hover:not(:disabled) svg { transform: translate(2px, -2px); color: var(--ak-gold); } }
  .ak-sug:active:not(:disabled) { background: rgba(var(--ak-gold-rgb), .12); }
  .ak-sug:disabled { opacity: .45; cursor: default; }
  @keyframes ak-row { from { opacity: 0; transform: translateY(10px); } }
  /* вопрос ученика — пузырём справа, ответ Инфли — текстом слева, с действиями под ним (как в современных чатах) */
  .ak-q { align-self: flex-end; max-width: 86%; margin: 12px 0 10px; padding: 9px 13px; border-radius: 18px 18px 6px 18px; font: 500 15px/1.45 var(--ds-sans); color: #FFF4DA;
    background: linear-gradient(135deg, rgba(var(--ak-gold-rgb), .26), rgba(var(--ak-gold-rgb), .14)); box-shadow: inset 0 0 0 1px rgba(var(--ak-gold-rgb), .3); overflow-wrap: anywhere; animation: ak-row .3s ease-out both; }
  .ak-a { margin: 0 0 6px; font: 16px/1.62 var(--ds-sans); color: var(--ak-ink); overflow-wrap: anywhere; }
  .ak-a.typing { white-space: pre-wrap; }
  .ak-a p { margin: 0 0 8px; } .ak-a p:last-child { margin-bottom: 0; }
  .ak-a b { color: var(--ak-gold-hi); font-weight: 700; }
  .ak-a ul, .ak-a ol { margin: 4px 0 8px; padding-left: 20px; } .ak-a li { margin: 2px 0; } .ak-a li::marker { color: var(--ak-gold); }
  /* лимит: сколько осталось — монетками; кончились — карточка с покупкой прямо в разговоре */
  .ak-quota { display: inline-flex; align-items: center; gap: 5px; font: 500 12px/1 var(--ds-mono); color: var(--ak-ink3); font-variant-numeric: tabular-nums; }
  .ak-quota i { width: 7px; height: 7px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #FFF1BC, #DDAF3E 58%, #946E10); }
  .ak-quota.low { color: #FFB49A; }
  .ak-out { margin: 10px 0; padding: 14px; border-radius: 18px; background: rgba(var(--ak-gold-rgb), .08); box-shadow: inset 0 0 0 1px rgba(var(--ak-gold-rgb), .25); }
  .ak-out b { display: block; font: 700 15px/1.3 var(--ds-sans); margin-bottom: 4px; }
  .ak-out p { margin: 0 0 10px; font: 14px/1.45 var(--ds-sans); color: var(--ak-ink2); }
  .ak-buy { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px 0 10px; border: 0; border-radius: 999px; cursor: pointer; font: 700 14px var(--ds-sans); color: var(--ak-on-gold);
    background: radial-gradient(circle at 30% 25%, #FFF1BC, #E3B544 60%, #A67C14); box-shadow: inset 0 0 0 1.5px #8E690F; }
  .ak-buy:disabled { opacity: .5; cursor: default; }
  .ak-form .vi-btn { --vi-bg: transparent; --vi-ink: var(--ak-ink3); --vi-ring: var(--ak-gold); width: 36px; height: 36px; margin-bottom: 1px; }
  .ak-live { color: var(--ak-ink3); font-style: italic; }
  /* аватар собеседника в «Чтении» — портрет или печать с инициалами */
  .ak-face-ph { width: 36px; height: 36px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; flex: none; background: #3A3128; color: var(--ak-gold);
    font: 700 13px var(--ds-sans); box-shadow: inset 0 0 0 1.5px rgba(var(--ak-gold-rgb), .45); }
  .ak-face-ph img { width: 100%; height: 100%; object-fit: cover; filter: sepia(.25) contrast(1.05); }
  .ak-w { display: inline-block; white-space: pre; animation: ak-word .36s ease-out both; }
  @keyframes ak-word { from { opacity: 0; filter: blur(5px); transform: translateY(2px); } to { opacity: 1; filter: none; transform: none; } }
  .ak-caret { display: inline-block; width: 8px; height: 1.05em; margin-left: 2px; vertical-align: -2px; border-radius: 2px; background: var(--ak-gold); animation: ak-blink .9s steps(2) 3 both; }
  @keyframes ak-blink { 0% { opacity: 1; } 100% { opacity: 0; } }
  .ak-turn { display: flex; align-items: center; gap: 10px; margin: 14px 0 4px; color: var(--ak-gold); }
  .ak-turn::before, .ak-turn::after { content: ''; flex: 1; height: 1px; background: var(--ak-line); }
  /* ожидание: монетка крутится, занятие с бликом, строки-заготовки */
  .ak-think { display: flex; flex-direction: column; gap: 9px; margin: 4px 0 8px; }
  .ak-busy { display: flex; align-items: center; gap: 10px; font: 600 14px/1.2 var(--ds-sans); }
  .ak-busy b { font-weight: 600; background: linear-gradient(90deg, var(--ak-ink3) 0 30%, var(--ak-gold-hi) 48%, var(--ak-ink3) 66% 100%); background-size: 280% 100%;
    -webkit-background-clip: text; background-clip: text; color: transparent; animation: ak-shine 1.7s linear infinite; }
  @keyframes ak-shine { from { background-position: 100% 0; } to { background-position: -180% 0; } }
  .ak-coin { width: 16px; height: 16px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #FFF1BC, #DDAF3E 58%, #946E10); box-shadow: inset 0 0 0 1.2px #8E690F;
    animation: ak-flip 1s linear infinite; }
  @keyframes ak-flip { 0% { transform: scaleX(1); } 25% { transform: scaleX(.1); } 50% { transform: scaleX(-1); filter: brightness(.75); } 75% { transform: scaleX(-.1); } 100% { transform: scaleX(1); } }
  .ak-line { display: block; height: 8px; border-radius: 4px; background: linear-gradient(90deg, rgba(var(--ak-tint), .06) 0 30%, rgba(var(--ak-gold-rgb), .22) 50%, rgba(var(--ak-tint), .06) 70% 100%);
    background-size: 280% 100%; animation: ak-shine 1.5s linear infinite; }
  .ak-line:nth-of-type(1) { width: 92%; } .ak-line:nth-of-type(2) { width: 78%; animation-delay: .12s; } .ak-line:nth-of-type(3) { width: 46%; animation-delay: .24s; }
  .ak-err { display: flex; gap: 10px; align-items: center; margin: 8px 0; padding: 11px 12px; border-radius: 14px; font: 14px/1.4 var(--ds-sans); color: var(--ak-ink);
    background: rgba(255, 120, 90, .1); box-shadow: inset 0 0 0 1px rgba(255, 120, 90, .2); }
  .ak-err button { margin-left: auto; flex: none; border: 0; background: none; color: var(--ak-gold); font: 700 14px var(--ds-sans); cursor: pointer; display: inline-flex; gap: 5px; align-items: center; }

  .ak-foot { flex: none; padding: 0 12px 12px; }
  .ak-chips { display: flex; gap: 6px; overflow-x: auto; padding: 2px 2px 10px; scrollbar-width: none; margin-right: -12px; padding-right: 24px;
    -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 36px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 36px), transparent); }
  .ak-chips::-webkit-scrollbar { display: none; }
  .ak-chip { flex: none; height: 32px; padding: 0 12px; border-radius: 999px; border: 0; cursor: pointer; font: 600 13px var(--ds-sans); color: var(--ak-ink2);
    background: rgba(var(--ak-tint), .06); box-shadow: inset 0 0 0 1px var(--ak-line); transition: background-color .15s, color .15s, box-shadow .15s; animation: ak-row .35s ease-out both; }
  .ak-chip:active:not(:disabled) { color: var(--ak-ink); background: rgba(var(--ak-gold-rgb), .16); }
  @media (hover: hover) { .ak-chip:hover:not(:disabled) { color: var(--ak-ink); background: rgba(var(--ak-gold-rgb), .12); box-shadow: inset 0 0 0 1px rgba(var(--ak-gold-rgb), .3); } }
  .ak-chip:disabled { opacity: .4; cursor: default; }
  .ak-form { display: flex; align-items: flex-end; gap: 6px; padding: 5px 5px 5px 6px; border-radius: 20px; background: rgba(var(--ak-tint), .06); box-shadow: inset 0 0 0 1px var(--ak-line);
    transition: box-shadow .2s, background-color .2s; }
  .ak-form:focus-within { background: rgba(var(--ak-tint), .08); box-shadow: inset 0 0 0 1px rgba(var(--ak-gold-rgb), .55), 0 0 0 4px rgba(var(--ak-gold-rgb), .12); }
  .ak-form textarea { flex: 1; min-width: 0; resize: none; min-height: 40px; box-sizing: border-box; padding: 9px 8px; border: 0; background: transparent; outline: none;
    -webkit-appearance: none; appearance: none; border-radius: 0; box-shadow: none; overflow-y: hidden; overscroll-behavior: contain;
    scrollbar-width: thin; scrollbar-color: rgba(var(--ak-tint), .25) transparent; color: var(--ak-ink); font: 15.5px/22px var(--ds-sans); transition: height .12s ease-out; }
  .ak-form textarea::-webkit-scrollbar { width: 4px; } .ak-form textarea::-webkit-scrollbar-track { background: transparent; }
  .ak-form textarea::-webkit-scrollbar-thumb { background: rgba(var(--ak-tint), .25); border-radius: 4px; }
  /* смена карточки в разговоре урока: строка-разделитель с её названием */
  .ak-topic { display: flex; align-items: center; gap: 10px; margin: 14px 0 10px; color: var(--ak-ink3); font: 600 12px/1.3 var(--ds-sans); letter-spacing: .02em; animation: ak-row .3s ease-out both; }
  .ak-topic::before, .ak-topic::after { content: ''; flex: 1; height: 1px; background: var(--ak-line); }
  .ak-topic span { max-width: 78%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ak-topic.now { color: var(--ak-gold); }
  .ak-form textarea::placeholder { color: var(--ak-ink3); }
  /* поле — без своей квадратной обводки: фокус показывает скруглённая рамка всего поля (жалоба владельца 29.11, вечер) */
  .ak-form textarea:focus, .ak-form textarea:focus-visible { outline: none !important; box-shadow: none !important; border: 0 !important; }
  /* под ответом — действия: прослушать, проще, пример, скопировать */
  .ak-ans { display: block; align-self: stretch; width: 100%; margin: 0 0 10px; }
  .ak-acts { display: flex; flex-direction: row; flex-wrap: wrap; gap: 6px; width: 100%; margin: 6px 0 2px; animation: ak-row .3s ease-out both; }
  .ak-acts button { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px; border-radius: 999px; border: 0; cursor: pointer;
    font: 600 12.5px var(--ds-sans); color: var(--ak-ink2); background: rgba(var(--ak-tint), .06); box-shadow: inset 0 0 0 1px var(--ak-line); transition: background-color .15s, color .15s; }
  .ak-acts button:hover:not(:disabled) { color: var(--ak-ink); background: rgba(var(--ak-gold-rgb), .12); }
  .ak-acts button.on { color: var(--ak-on-gold); background: var(--ak-gold); box-shadow: none; }
  .ak-acts button:disabled { opacity: .45; cursor: default; }
  .ak-acts button:focus-visible { outline: 2px solid var(--ak-gold); outline-offset: 2px; }
  .ak-send { width: 38px; height: 38px; border-radius: 50%; border: 0; flex: none; display: grid; place-items: center; cursor: pointer; color: var(--ak-on-gold);
    background: radial-gradient(circle at 35% 30%, var(--ak-gold-hi), var(--ak-gold) 58%, var(--ak-gold2)); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ak-gold2) 80%, #000); transition: transform .12s, opacity .2s, filter .2s; }
  .ak-send:disabled { opacity: .28; filter: grayscale(.7); cursor: default; }
  .ak-send.flip { animation: ak-flip .5s linear; }
  .ak-send:active:not(:disabled) { transform: scale(.92); }

  @media (prefers-reduced-motion: reduce) {
    .ak *, .ak-card, .ak-aura { animation: none !important; transition: none !important; }
    .ak-w { filter: none; opacity: 1; }
  }
`;

/* гильош — тонкие волнистые кольца, как на купюре: радиус кольца колеблется синусом, у соседних колец — сдвиг фазы */
const GUIL = (() => {
  const out = [];
  for (let k = 0; k < 18; k += 1) {
    const r0 = 64 + k * 11; const amp = 6 + (k % 3) * 2; const ph = k * 0.5; let d = '';
    for (let i = 0; i <= 360; i += 2) {
      const t = (i * Math.PI) / 180; const r = r0 + amp * Math.sin(20 * t + ph);
      d += `${i ? 'L' : 'M'}${(280 + r * Math.cos(t)).toFixed(1)},${(280 + r * Math.sin(t)).toFixed(1)}`;
    }
    out.push(d);
  }
  return out;
})();
function GuillocheRings({ className }) {
  return <svg className={className} viewBox="0 0 560 560" aria-hidden="true">{GUIL.map((d, i) => <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="0.8" />)}</svg>;
}

// ответ — потоком: слова добавляются по одному (абзац растёт строка за строкой), каждое проявляется из размытия;
// весь ответ — не дольше 1,6 с, в конце мигает золотая каретка
function Words({ text }) {
  const reduced = useReducedMotion();
  const words = String(text).trim().match(/\S+\s*/g) || [];
  const [n, setN] = useState(reduced ? words.length : 0);
  useEffect(() => {
    if (reduced) { setN(words.length); return undefined; }
    const per = Math.min(40, 1600 / Math.max(1, words.length)); const t0 = performance.now(); let id;
    const step = (t) => { const k = Math.min(words.length, 1 + Math.floor((t - t0) / per)); setN(k); if (k < words.length) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, reduced]);
  // перенос строки (абзац) — обычным текстом после слова, чтобы pre-wrap его показал
  return (
    <>
      {words.slice(0, n).map((w, i) => (/\n/.test(w)
        ? <React.Fragment key={i}><span className="ak-w">{w.replace(/\s+$/, '')}</span>{w.match(/\s+$/)[0]}</React.Fragment>
        : <span key={i} className="ak-w">{w}</span>))}
      {!reduced && <i className="ak-caret" aria-hidden="true" />}
    </>
  );
}
// между репликами до ответа и после — черта с галочкой: дальше разбор без штрафа
const Turn = () => <div className="ak-turn" data-testid="ask-turn" role="separator" aria-label="Ответ дан — дальше разбор без штрафа"><Check size={14} aria-hidden="true" /></div>;
/* ответ после «печати» — с разметкой: **жирное**, списки «- …» и «1. …». Пока слова приходят потоком — простым текстом,
   чтобы разметка не мигала */
function ChatFormula({ tex }) {
  const ref = useRef(null);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const wrapper = ref.current;
    const math = wrapper.querySelector('.katex-html');
    if (!math) return undefined;
    const measure = () => setWide(math.getBoundingClientRect().width > wrapper.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    observer.observe(math);
    return () => observer.disconnect();
  }, [tex]);
  return <span ref={ref} className="ak-formula" data-wide={wide || undefined} tabIndex={wide ? 0 : undefined}>
    <Tex tex={tex} />
  </span>;
}
function inlineMd(t) {
  return t.split(/(\*\*[^*]+\*\*|\$\$[^$]+\$\$|\$[^$]+\$)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <b key={i}>{inlineMd(part.slice(2, -2))}</b>;
    if (part.length > 2 && part.startsWith('$') && part.endsWith('$')) {
      const n = part.startsWith('$$') ? 2 : 1;
      return <ChatFormula key={i} tex={part.slice(n, -n)} />;
    }
    return part;
  });
}
function Rich({ text }) {
  const blocks = String(text).trim().split(/\n{2,}/);
  return blocks.map((b, i) => {
    const lines = b.split('\n');
    if (lines.every((l) => /^\s*([-•–]|\d+[.)])\s+/.test(l))) {
      const ordered = /^\s*\d/.test(lines[0]);
      const items = lines.map((l, k) => <li key={k}>{inlineMd(l.replace(/^\s*([-•–]|\d+[.)])\s+/, ''))}</li>);
      return ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
    }
    return <p key={i}>{lines.map((l, k) => <React.Fragment key={k}>{k > 0 && <br />}{inlineMd(l)}</React.Fragment>)}</p>;
  });
}
/* ПОД ОТВЕТОМ — что можно сделать с ним (пункт владельца 29.11, вечер: «поработать над дизайном нейросети — и функционала
   нового»): прослушать голосом (озвучивает браузер, по-русски), попросить проще или пример — одним касанием, без набора, —
   и скопировать. Озвучка — speechSynthesis: звук не уходит никуда, его делает само устройство */
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
const plainOf = (t) => String(t || '').replace(/\*\*/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\$/g, '');
function Actions({ m, last, onFollow, busy }) {
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => () => { if (speaking && canSpeak()) window.speechSynthesis.cancel(); }, [speaking]);
  const speak = () => {
    if (!canSpeak()) return;
    const ss = window.speechSynthesis;
    if (speaking) { ss.cancel(); setSpeaking(false); return; }
    ss.cancel();
    const u = new window.SpeechSynthesisUtterance(plainOf(m.text));
    u.lang = 'ru-RU'; u.rate = 1.02;
    const ru = ss.getVoices().find((v) => /^ru/i.test(v.lang)); if (ru) u.voice = ru;
    u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false);
    setSpeaking(true); ss.speak(u);
  };
  const copy = () => {
    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1600); };
    try { navigator.clipboard.writeText(plainOf(m.text)).then(done, () => {}); } catch { /* нет буфера обмена */ }
  };
  return (
    <div className="ak-acts" role="group" aria-label="Что сделать с ответом" data-testid="ask-actions">
      {canSpeak() && <button type="button" className={speaking ? 'on' : ''} onClick={speak} data-testid="ask-speak" aria-pressed={speaking}>{speaking ? <Square size={13} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}{speaking ? 'Стоп' : 'Прослушать'}</button>}
      {last && <button type="button" disabled={busy} onClick={() => onFollow('Объясни проще, в двух-трёх предложениях')} data-testid="ask-simpler"><Sparkles size={14} aria-hidden="true" />Проще</button>}
      {last && <button type="button" disabled={busy} onClick={() => onFollow('Приведи пример из жизни')} data-testid="ask-example"><Lightbulb size={14} aria-hidden="true" />Пример</button>}
      <button type="button" onClick={copy} data-testid="ask-copy">{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? 'Скопировано' : 'Копировать'}</button>
    </div>
  );
}
function AnswerSources({ sources }) {
  if (!Array.isArray(sources) || !sources.length) return null;
  const valid = sources.filter((source) => [source?.chapter, source?.section].every((part) =>
    typeof part === 'string' && /^[a-z0-9-]+$/.test(part)));
  return valid.length > 0 && <div className="ak-sources" aria-label="Материалы курса" data-testid="ask-sources">
    {valid.map((source) => (
      <details key={source.step || source.section}>
        <summary>{source.title}</summary>
        <Rich text={source.text} />
        <a href={`/book/${source.chapter}#${source.section}`} target="_blank" rel="noopener noreferrer">
          Открыть раздел учебника ↗
        </a>
      </details>
    ))}
  </div>;
}
function Reply({ m, fresh, onDone, last = false, onFollow = null, busy = false }) {
  const [typing, setTyping] = useState(fresh && !m.text.includes('$'));
  useEffect(() => {
    if (!fresh) return undefined;
    const t = setTimeout(() => { setTyping(false); if (onDone) onDone(); }, 1900);
    return () => clearTimeout(t);
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  if (m.role === 'user') return <div className="ak-q" data-testid="ask-msg" data-role="user">{m.text}</div>;
  return (
    <div className="ak-ans">
      <div className={`ak-a${typing ? ' typing' : ''}`} data-testid="ask-msg" data-role="assistant">{typing ? <Words text={m.text.replace(/\*\*/g, '')} /> : <Rich text={m.text} />}</div>
      {!typing && <AnswerSources sources={m.sources} />}
      {!typing && onFollow && <Actions m={m} last={last} onFollow={onFollow} busy={busy} />}
    </div>
  );
}
function Thinking() {
  const [k, setK] = useState(0);
  useEffect(() => { const t = setInterval(() => setK((x) => x + 1), 2000); return () => clearInterval(t); }, []);
  return (
    <div className="ak-think" data-testid="ask-typing" role="status" aria-label="Инфля думает">
      <span className="ak-busy" aria-hidden="true"><i className="ak-coin" /><b key={k}>{BUSY[k % BUSY.length]}…</b></span>
      <i className="ak-line" /><i className="ak-line" /><i className="ak-line" />
    </div>
  );
}

async function postAsk(body) {
  const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) });
  let data = {}; try { data = await r.json(); } catch { /* пустой ответ */ }
  return { status: r.status, data };
}

/* Карточка вырастает из Инфли: оболочка (тот же тёмный фон) летит от монетки в шапке к месту карточки и растёт, монетка
   по дуге перелетает в угол карточки, содержимое проявляется, когда оболочка на месте. dir −1 — то же назад.
   Обещание конца анимации — или null, если анимировать нечем (нет Инфли в шапке, нет Web Animations). */
function morph(dir, { card, ava, coin, shell, back, origin }) {
  if (!card || !ava || !coin || !shell || !origin || typeof card.animate !== 'function') return null;
  const or = origin.getBoundingClientRect(); const cr = card.getBoundingClientRect(); const ar = ava.getBoundingClientRect();
  if (!or.width || !ar.width || !cr.width) return null;
  const open = dir > 0;
  const sz = Math.max(or.width, or.height);
  const from = { left: `${or.left + or.width / 2 - sz / 2}px`, top: `${or.top + or.height / 2 - sz / 2}px`, width: `${sz}px`, height: `${sz}px`, borderRadius: `${sz / 2}px` };
  const to = { left: `${cr.left}px`, top: `${cr.top}px`, width: `${cr.width}px`, height: `${cr.height}px`, borderRadius: '28px' };
  const dur = open ? 560 : 400;
  const ease = open ? 'cubic-bezier(.22, 1, .3, 1)' : 'cubic-bezier(.5, 0, .75, .2)';
  shell.style.opacity = '1';
  const dx = or.left + or.width / 2 - (ar.left + ar.width / 2); const dy = or.top + or.height / 2 - (ar.top + ar.height / 2);
  const sc = Math.max(0.6, Math.min(1.8, or.height / ar.height));
  Object.assign(coin.style, { left: `${ar.left}px`, top: `${ar.top}px`, width: `${ar.width}px`, height: `${ar.height}px`, opacity: '1' });
  ava.style.opacity = '0';
  const anims = [
    shell.animate(open ? [from, to] : [to, from], { duration: dur, easing: ease, fill: 'both' }),
    coin.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${sc})` },
      { offset: 0.45, transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 30}px) scale(${(sc + 1.2) / 2}) rotate(-16deg)` },
      { transform: 'none' },
    ], { duration: dur, easing: open ? 'cubic-bezier(.3, 1.2, .5, 1)' : 'cubic-bezier(.5, 0, .75, 0)', fill: 'both', direction: open ? 'normal' : 'reverse' }),
    card.animate(open ? [{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }], { duration: dur, fill: 'both' }),
  ];
  if (back) anims.push(back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, fill: 'both', direction: open ? 'normal' : 'reverse' }));
  return Promise.all(anims.map((a) => a.finished)).then(() => {
    if (!open) return;
    shell.style.opacity = '0'; coin.style.opacity = '0'; ava.style.opacity = '';
    anims.forEach((a) => a.cancel());
  });
}

/* context — задание (вид, условие, варианты, верный ответ, разбор, ответ ученика), mode — before|after,
   threadKey — карточка урока, onAsked(mode) — вопрос отправлен (до ответа урок отмечает подсказку),
   origin — ref на Инфлю в шапке урока: из неё карточка вырастает и в неё сворачивается */
/* face — собеседник вместо Инфли (разговор с автором из «Чтения»): { name, sub, photo, initials }; onBuy — купить пакет
   вопросов, не выходя из урока (src/ask-pack.js) → { ok, text, credits } */
export default function AskPanel({ context, mode, threadKey, topic = '', onAsked, onClose, origin, onDock, face = null, onBuy = null }) {
  const reduced = useReducedMotion();
  const wide = useMedia('(min-width: 1024px)');
  const [geo, setGeo] = useState(() => (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(min-width: 1024px)').matches ? loadGeo() : null));
  const [sheetH, setSheetH] = useState(SHEET_H);
  // Клавиатура меняет видимую область, но не выбранную пользователем высоту.
  const [viewport, setViewport] = useState(null);
  useLayoutEffect(() => {
    if (wide) return undefined;
    const vv = window.visualViewport;
    const sync = () => setViewport({ top: vv?.offsetTop ?? 0, height: vv?.height ?? window.innerHeight });
    sync();
    window.addEventListener('resize', sync);
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    return () => {
      window.removeEventListener('resize', sync);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
    };
  }, [wide]);
  const mobileView = !wide && viewport;
  const availableH = mobileView ? mobileView.height : window.innerHeight;
  const [grip, setGrip] = useState('');
  const drag = useRef(null);
  const [msgs, setMsgs] = useState(() => THREADS.get(threadKey) || []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [left, setLeft] = useState(null);
  const [fresh, setFresh] = useState(-1);
  const [flip, setFlip] = useState(0);
  const [credits, setCredits] = useState(null);
  const [outOf, setOutOf] = useState(false);
  const [buying, setBuying] = useState(null);
  const [live, setLive] = useState('');
  const [phase, setPhase] = useState('');
  const placed = wide && geo;
  const log = useRef(null);
  const input = useRef(null);
  const card = useRef(null); const ava = useRef(null); const coin = useRef(null); const shell = useRef(null); const back = useRef(null);
  const pending = useRef(null);
  const closing = useRef(false);
  const parts = () => ({ card: card.current, ava: ava.current, coin: coin.current, shell: shell.current, back: back.current, origin: origin && origin.current });
  const save = (next) => { THREADS.set(threadKey, next); setMsgs(next); };
  /* один разговор на урок (жалоба 01.12, bz-i2: «нейросеть не видит контекст — я до этого писал про формулу, а она не
     помнит»): раньше у каждой карточки был свой разговор, и на следующей Инфля начинала с чистого листа. Теперь урок
     передаёт один threadKey и topic — о чём сейчас речь; сменилась карточка — в разговоре строка-разделитель с её
     названием, а прежние реплики идут на сервер историей */
  const lastTopic = [...msgs].reverse().find((m) => m.topic);
  const newTopic = !!topic && msgs.length > 0 && (!lastTopic || lastTopic.topic !== topic);

  /* поле растёт с текстом (пункт владельца 30.11, п. 15: «когда много ввёл, видно буквально полтора предложения»): до 38%
     высоты экрана (не больше 260 px), дальше — прокрутка; пока текст помещается, полосы прокрутки нет (на телефоне она
     была серой полосой в поле — п. 7) */
  useLayoutEffect(() => {
    const el = input.current; if (!el || typeof window === 'undefined') return;
    el.style.height = 'auto';
    const max = Math.max(76, Math.min(260, Math.round(availableH * 0.38)));
    const h = Math.min(max, el.scrollHeight);
    el.style.height = `${h}px`;
    el.style.overflowY = el.scrollHeight > max + 1 ? 'auto' : 'hidden';
  }, [text, availableH]);
  useLayoutEffect(() => {
    const done = reduced ? null : morph(1, parts());
    if (!done) setPhase('enter');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Audio.play('paper');
    const done = reduced ? null : morph(-1, parts());
    if (!done) { onClose(); return; }
    done.then(onClose, onClose);
  };
  const closeRef = useRef(close); closeRef.current = close;
  // сколько вопросов осталось — сразу при открытии (бесплатные — 15 на аккаунт за всё время — и купленные)
  useEffect(() => {
    const account = loadAccount(); if (!account) return;
    fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ token: account.token, action: 'status' }) })
      .then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && typeof d.left === 'number') { setLeft(d.left); setCredits(d.credits || 0); setOutOf(d.left === 0 && !d.credits); } }).catch(() => {});
  }, []);
  // уроку — стоит ли карточка на своём месте справа (тогда урок сдвинут влево) или её унесли
  useEffect(() => { if (onDock) onDock(!placed); }, [placed, onDock]);
  useEffect(() => {
    if (!wide || !geo) return undefined;
    const fit = () => setGeo((g) => (g ? fitGeo(g) : g));
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [wide, !!geo]); // eslint-disable-line react-hooks/exhaustive-deps
  /* тянем: пока ведём — меняем стиль карточки напрямую (без перерисовки разговора), отпустили — запоминаем.
     kind: move — шапка на ПК, sheet — шапка или полоска на телефоне, n/s/e/w/… — край или угол на ПК */
  const startDrag = (kind) => (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (kind === 'move' && e.target.closest('button, a, input, textarea')) return;
    const el = card.current; if (!el) return;
    const isWide = window.matchMedia('(min-width: 1024px)').matches;
    const k = kind === 'move' && !isWide ? 'sheet' : kind;
    drag.current = { kind: k, sx: e.clientX, sy: e.clientY, r: el.getBoundingClientRect(), moved: false, last: null };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* не поддерживается */ }
  };
  const moveDrag = (e) => {
    const d = drag.current; const el = card.current; if (!d || !el) return;
    const dx = e.clientX - d.sx; const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) { d.moved = true; setGrip(d.kind === 'move' || d.kind === 'sheet' ? 'dragging' : 'sizing'); }
    const vw = window.innerWidth; const vh = window.innerHeight;
    if (d.kind === 'sheet') {
      const h = Math.round(clamp(d.r.height - dy, 120, availableH - 24));
      d.last = h; Object.assign(el.style, { height: `${h}px`, maxHeight: 'calc(100% - 24px)' });
      return;
    }
    const g = d.kind === 'move' ? fitGeo({ x: d.r.left + dx, y: d.r.top + dy, w: d.r.width, h: d.r.height }, vw, vh) : sizeGeo(d.r, d.kind, dx, dy, vw, vh);
    d.last = g;
    Object.assign(el.style, { left: `${g.x}px`, top: `${g.y}px`, width: `${g.w}px`, height: `${g.h}px`, right: 'auto', bottom: 'auto', maxHeight: 'none' });
  };
  const endDrag = () => {
    const d = drag.current; drag.current = null; setGrip('');
    if (!d || !d.moved || d.last == null) return;
    if (d.kind === 'sheet') {
      // утянули почти до низа — закрыть, иначе оставить новую высоту
      if (d.last < Math.min(260, d.r.height * 0.55)) { card.current.style.height = `${d.r.height}px`; SHEET_H = null; close(); return; }
      SHEET_H = d.last; setSheetH(d.last); return;
    }
    setGeo(d.last); saveGeo(d.last);
  };
  const dragProps = (kind) => ({ onPointerDown: startDrag(kind), onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag });
  const redock = () => { if (!geo) return; setGeo(null); saveGeo(null); const el = card.current; if (el) el.removeAttribute('style'); };
  const cardStyle = placed ? { left: geo.x, top: geo.y, width: geo.w, height: geo.h, right: 'auto', bottom: 'auto', maxHeight: 'none' }
    : mobileView ? { height: sheetH || undefined, maxHeight: sheetH ? 'calc(100% - 24px)' : 'min(80vh, 680px, 100% - 24px)' } : undefined;
  useEffect(() => { const el = log.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }, [msgs, busy, error, reduced]);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, []);

  const send = async (q, base = msgs) => {
    const question = String(q || '').trim().slice(0, MAX_Q);
    if (!question || busy) return;
    const account = loadAccount();
    if (!account || !account.token) { setError({ text: 'Спросить Инфлю можно из аккаунта — войдите в профиль.' }); return; }
    Audio.play('tick'); setFlip((f) => f + 1);
    const history = base.map((m) => ({ role: m.role, text: m.text }));
    const next = [...base, { role: 'user', text: question, mode, topic: topic || undefined }];
    save(next); setText(''); setBusy(true); setError(null);
    pending.current = question;
    try {
      const r = await postAsk({ token: account.token, mode, question, context, history });
      if (r.status === 200 && r.data && r.data.answer) {
        const done = [...next, { role: 'assistant', text: r.data.answer, sources: r.data.sources, mode, topic: topic || undefined }];
        save(done); setFresh(done.length - 1); setLeft(r.data.left ?? null); if (r.data.credits != null) setCredits(r.data.credits);
        // до ответа на задание вопрос — как подсказка; засчитываем, только когда Инфля ответила
        if (onAsked) onAsked(mode);
        Audio.play('paper');
      } else if (r.data && r.data.out) {
        // бесплатные кончились, купленных нет — вопрос не ушёл: вернём его в поле, ниже — покупка
        save(base); setText(question); setOutOf(true); setLeft(0); setCredits(0);
      } else {
        setError({ text: (r.data && r.data.error) || 'Не получилось — попробуйте ещё раз', off: !!(r.data && r.data.off), retry: r.status >= 500 && !(r.data && r.data.off) && !['auth', 'balance', 'model'].includes(r.data && r.data.kind) });
        if (r.data && r.data.left === 0) setLeft(0);
      }
    } catch { setError({ text: 'Нет связи — попробуйте ещё раз', retry: true }); }
    setBusy(false);
  };
  const retry = () => {
    const q = pending.current; if (!q) return;
    // повтор — тот же вопрос без второй реплики ученика
    const cut = msgs[msgs.length - 1] && msgs[msgs.length - 1].role === 'user' ? msgs.slice(0, -1) : msgs;
    send(q, cut);
  };
  const chips = mode === 'after' ? [wrong(context && context.ok), ...ASK_CHIPS.after.slice(1)] : ASK_CHIPS[mode] || ASK_CHIPS.before;
  const empty = !msgs.length && !busy && !error && !outOf;
  // новая карточка в продолжающемся разговоре — снова готовые вопросы (строкой внизу), пока не спросили о ней
  const fresh0 = msgs.length === 0 || newTopic;
  const out = outOf;
  const buyMore = async () => {
    if (!onBuy || buying === 'busy') return;
    setBuying('busy');
    const r = await onBuy();
    Audio.play(r.ok ? 'register' : 'down');
    if (r.ok) { setCredits(r.credits); setOutOf(false); setBuying({ ok: true, text: r.text }); } else setBuying({ ok: false, text: r.text });
  };
  const ctxLine = mode === 'persona' ? context && context.quote : mode === 'book' ? context && context.text : context && context.prompt;
  const quota = left == null ? null : left + (credits || 0);
  return (
    <div className={`ak${busy ? ' thinking' : ''}`} data-testid="ask-panel" data-mode={mode}
      style={mobileView ? { top: mobileView.top, height: mobileView.height, bottom: 'auto' } : undefined}>
      <style>{CSS}</style>
      <div className="ak-back" ref={back} onClick={close} aria-hidden="true" />
      <div className="ak-aura" aria-hidden="true" />
      <section className={`ak-card${busy ? ' thinking' : ''}${phase ? ` ${phase}` : ''}${grip ? ` ${grip}` : ''}`} ref={card} role="dialog" aria-label="Спросить Инфлю"
        style={cardStyle} data-placed={placed ? 'true' : undefined}>
        <div className="ak-deco" aria-hidden="true">
          <i className="ak-edge" />
          <div className="ak-face">
            <GuillocheRings className="ak-guil" /><GuillocheRings className="ak-guil low" />
            <i className="ak-holo" />
          </div>
        </div>
        {RZ.map((d) => <i key={d} className="ak-rz" data-dir={d} data-testid={`ask-rz-${d}`} aria-hidden="true" {...dragProps(d)} />)}
        <i className="ak-grab" aria-hidden="true" {...dragProps('sheet')} />
        <header className="ak-head" data-testid="ask-head" title={wide ? 'Перетащите, чтобы подвинуть; двойной щелчок — на место' : undefined}
          onDoubleClick={wide ? redock : undefined} {...dragProps('move')}>
          <span className="ak-ava" ref={ava} aria-hidden="true">{face
            ? <span className="ak-face-ph">{face.photo ? <img src={face.photo} alt="" /> : face.initials}</span>
            : <Mascot mood={busy ? 'think' : error ? 'cheer' : mode === 'after' && context && context.ok ? 'joy' : 'hello'} size={34} still={!busy} react={false} />}</span>
          <span className="ak-name" data-testid="ask-name">{face ? face.name : 'Инфля'}</span>
          {mode === 'before' && <span className="ak-tag" data-testid="ask-hint-note" title="Вопрос до ответа — как подсказка: задание засчитается «с подсказкой» и вернётся в повторение. После ответа — без штрафа."><Lightbulb size={12} aria-hidden="true" />подсказка</span>}
          {mode === 'after' && <span className="ak-tag after" data-testid="ask-after-note" title="Ответ дан — спрашивайте без штрафа"><Check size={12} aria-hidden="true" />разбор</span>}
          {face && face.sub && <span className="ak-tag after" data-testid="ask-face-sub">{face.sub}</span>}
          <span className="ak-sp" />
          {quota != null && (
            <span className={`ak-quota${quota <= 3 ? ' low' : ''}`} data-testid="ask-left" title={`Бесплатных осталось: ${left} из 15${credits ? `, купленных: ${credits}` : ''}`}
              aria-label={`Осталось вопросов: ${left}${credits ? `, купленных: ${credits}` : ''}`}><i aria-hidden="true" />{quota}</span>
          )}
          <button type="button" className="ak-x" aria-label="Закрыть разговор" data-testid="ask-close" onClick={close}><X size={17} /></button>
        </header>
        <div className="ak-log" ref={log} aria-live="polite">
          {ctxLine && <div className="ak-ctx" data-testid="ask-context" title={ctxLine}><CornerDownRight size={13} aria-hidden="true" /><span>{ctxLine}</span></div>}
          {/* готовые вопросы — пока ученик сам не начал писать (пункт владельца 29.11, вечер) */}
          {empty && !text.trim() && !live && (
            <div className="ak-sugs" role="group" aria-label="Готовые вопросы">
              {chips.map((c, i) => (
                <button key={c} type="button" className="ak-sug" data-testid="ask-chip" style={{ animationDelay: `${200 + i * 55}ms` }} disabled={out} onClick={() => send(c)}>
                  <b aria-hidden="true">{String(i + 1).padStart(2, '0')}</b><span>{c}</span><ArrowUpRight size={17} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, k) => (
            <React.Fragment key={k}>
              {k > 0 && m.role === 'user' && m.topic && m.topic !== (msgs[k - 1].topic || '') && <div className="ak-topic" data-testid="ask-topic"><span>{m.topic}</span></div>}
              {k > 0 && msgs[k - 1].mode === 'before' && m.mode === 'after' && <Turn />}
              <Reply m={m} fresh={k === fresh} last={k === msgs.length - 1} busy={busy || out} onFollow={(q) => send(q)} />
            </React.Fragment>
          ))}
          {mode === 'after' && msgs.length > 0 && msgs[msgs.length - 1].mode === 'before' && <Turn />}
          {newTopic && !busy && <div className="ak-topic now" data-testid="ask-topic" data-now="true"><span>Теперь — {topic}</span></div>}
          {busy && <Thinking />}
          {error && (
            <div className="ak-err" role="alert" data-testid={error.off ? 'ask-off' : 'ask-error'}>
              <span>{error.off ? 'Инфля скоро научится отвечать: помощник ещё не подключён.' : error.text}</span>
              {error.retry && <button type="button" onClick={retry} data-testid="ask-retry"><RotateCcw size={15} aria-hidden="true" />Ещё раз</button>}
            </div>
          )}
          {out && (
            <div className="ak-out" role="status" data-testid="ask-out">
              <b>Бесплатные вопросы закончились</b>
              <p>{onBuy ? 'У аккаунта их 15 на всё время. Дальше Инфля отвечает за монеты: 10 вопросов — в лавке или прямо здесь.' : 'У аккаунта их 15 на всё время. Ещё 10 вопросов — за монеты в лавке, во вкладке «Полезное».'}</p>
              {onBuy && <button type="button" className="ak-buy" disabled={buying === 'busy'} onClick={buyMore} data-testid="ask-buy"><Mascot mood="hello" size={20} still react={false} />Купить 10 вопросов</button>}
            </div>
          )}
          {buying && buying !== 'busy' && <div className={buying.ok ? 'ak-q' : 'ak-err'} role="status" data-testid="ask-buy-result">{buying.text}</div>}
        </div>
        <div className="ak-foot">
          {/* после ответа — свои кнопки под ним («Проще», «Пример»); строка готовых вопросов — только пока пусто в поле */}
          {!empty && !text.trim() && !live && fresh0 && !busy && (
            <div className="ak-chips" role="group" aria-label="Готовые вопросы">
              {chips.map((c, i) => <button key={c} type="button" className="ak-chip" style={{ animationDelay: `${i * 45}ms` }} disabled={busy || out} data-testid="ask-chip" onClick={() => send(c)}>{c}</button>)}
            </div>
          )}
          {live && <div className="ak-live" data-testid="ask-live"><LiveText text={live} testid="ask-live-text" /></div>}
          <form className="ak-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <textarea ref={input} rows={1} value={text} maxLength={MAX_Q} placeholder={face ? 'Ваш вопрос автору, без личных данных' : 'Свой вопрос, без личных данных'} aria-label={face ? `Вопрос: ${face.name}` : 'Вопрос Инфле'} data-testid="ask-input" disabled={out}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} />
            {/* сказать голосом (src/voice-input.jsx): распознанное дописывается в поле — отправить можно, проверив текст */}
            <VoiceButton disabled={out || busy} testid="ask-voice" onLive={setLive} onText={(t) => setText((x) => appendSpoken(x, t).slice(0, MAX_Q))}
              onError={(why) => setError({ text: why })} />
            <button type="submit" key={flip} className={`ak-send${flip ? ' flip' : ''}`} aria-label="Спросить" disabled={busy || !text.trim() || out} data-testid="ask-send"><ArrowUp size={18} strokeWidth={2.6} /></button>
          </form>
        </div>
      </section>
      <span className="ak-shell" ref={shell} aria-hidden="true" />
      <span className="ak-coin-fly" ref={coin} aria-hidden="true"><Mascot mood="hello" size={34} still react={false} /></span>
    </div>
  );
}
