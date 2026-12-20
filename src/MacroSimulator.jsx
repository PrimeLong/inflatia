import { winterSeason } from './learn/season.js';
import { createPortal } from 'react-dom';
import React, { useState, useEffect, Suspense } from 'react';
import { syncProgress, fetchRoom, track, trackDaily } from './lib/client.js';
import {
  Landmark, Coins, Globe2, TrendingUp, TrendingDown, Users, Scale, ShieldCheck, X, AlertTriangle, Target, Volume2,
  VolumeX, Music, Trophy, Lock, Share2, GraduationCap, BookOpenText, Crown, Gavel, Hammer, Play, Calendar, BookOpen,
  Vote, Layers, Award, BarChart3, Medal, Handshake, HeartHandshake, LifeBuoy, Ban, DoorOpen, Factory, Wheat, Route,
  UserRound, Map as MapIcon, ShoppingBag, Ellipsis, Newspaper,
  SkipBack, SkipForward, Pause, Heart, ThumbsDown,
} from 'lucide-react';
// звуковой движок подгружается по первому клику — в стартовом файле только обёртка
import { Audio } from './audio/lazy.js';
import { BrandLoader } from './logo.jsx';
import { useAccount, loadAccount, refreshAccount, NameGate } from './account.jsx';
import { isGuest, GUEST_START, GUEST_SAVE, GUEST_LOGIN } from './lib/guest.js';
import { WORLD_TRIAL, trialActive, trialEnded, tickTrial, trialLeft } from './lib/world-trial.js';
import { router, useHistoryLayer } from './lib/route.js';
import { TRACK } from './learn/track.js';
import { reportCrash } from './lib/crash.js';
import { isChunkError, reloadOnce, reloadPending } from './lib/chunk-reload.js';
import { checkReturn } from './lib/retention.js';
import {
  DS_THEMES, appColors, learnThemeId, dsThemeId, learnMusic, learnSfx, worldMusic, setWorldMusic, worldSfx,
  setWorldSfx, worldVolume, setWorldVolume, learnMix, setLearnMix, worldThemeId, setWorldTheme, setLearnMusic, setLearnSfx, musicLikes, toggleMusicLike, musicDislikes, toggleMusicDislike, MOOD_TINT, setMusicPaused,
} from './ds-tokens.js';
import { DsRoot, Tabs } from './ds.jsx';
import {
  loadProgress as loadTextbookProgress, saveProgress as saveTextbookProgress, mergeTextbook, TEXTBOOK_PROGRESS_KEY,
  PROGRESS_EVENT,
} from './textbook/progress.js';
import { featureOpen, FeatureLocked, WorldTrialChip, WorldTrialEnd, WorldTrialSaved } from './learn-unlock.jsx';
import { BookLinkContext } from './booklink-context.js';
import { LATEST_NEWS_HEAD as LATEST_NEWS, readNewsSeen, newsForLearner, learnerSince, readFeedSeenAt, friendNewsSince } from './learn/news-head.js';
import { friendsState } from './lib/friends-store.js';
// профиль игрока живёт в src/account.jsx; сетевой экран и партия берут его отсюда
export { AuthModal, useAccount, emblemIcon, forgetAccount, loadAccount, accountKidsMode, EMBLEMS } from './account.jsx';

export { Audio };

export const THEMES = {
  ink: { id: 'ink', name: 'Ночная канцелярия', dark: true, colors: {
    bg: '#080E0D', bgVignette: '#0E201A', panel: '#111D19', panelAlt: '#172720', panelRaised: '#20372E',
    border: '#273C34', borderStrong: '#426256', hairline: '#20352E',
    text: '#F3F6EF', muted: '#C1D2CA', faint: '#A0B8AF',
    paper: '#EDE7D6', paperText: '#22261D', paperMuted: '#6B6754', paperRule: '#C9BFA0',
    gold: '#9CFFDA', goldSoft: '#B9FFE4', goldDim: 'rgba(156,255,218,0.14)', ink: '#1B1204',
    teal: '#59C7AD', tealDim: 'rgba(89,199,173,0.14)',
    rust: '#E07A5F', rustDim: 'rgba(224,122,95,0.14)',
    blue: '#7C9DC6', blueDim: 'rgba(124,157,198,0.14)',
    sel: '#164738', selText: '#EEFFF7', selBorder: '#62BE9B' } },
  slate: { id: 'slate', name: 'Холодный кабинет', dark: true, colors: {
    bg: '#0A1014', bgVignette: '#0C151B', panel: '#13202A', panelAlt: '#182833', panelRaised: '#1E3240',
    border: '#24404F', borderStrong: '#365C70', hairline: '#1B2E3A',
    text: '#DFE8EC', muted: '#A0B6C0', faint: '#8AA3AE',
    paper: '#E6E9E4', paperText: '#1C2428', paperMuted: '#63706F', paperRule: '#B7C2BF',
    gold: '#8FB8C9', goldSoft: '#BBDCEA', goldDim: 'rgba(143,184,201,0.14)', ink: '#08161C',
    teal: '#5FB396', tealDim: 'rgba(95,179,150,0.14)',
    rust: '#E08472', rustDim: 'rgba(224,132,114,0.14)',
    blue: '#82A3D0', blueDim: 'rgba(130,163,208,0.14)',
    sel: '#29404F', selText: '#F1F6F8', selBorder: '#4F7488' } },
  // светлая тема «Мира» — по умолчанию (docs/world.md, «Один облик»): тот же тёплый светлый фон, что в обучении
  chamber: { id: 'chamber', name: 'Дневная канцелярия', dark: false, colors: {
    bg: '#FFF8EE', bgVignette: '#FFFDF8', panel: '#FFFFFF', panelAlt: '#FFF3E4', panelRaised: '#FFFFFF',
    border: '#EEDFCB', borderStrong: '#DCC5A6', hairline: '#F3E8D8',
    text: '#26201C', muted: '#5A5049', faint: '#6E645B',
    paper: '#FFFDF8', paperText: '#26201C', paperMuted: '#6B6653', paperRule: '#E2CBAE',
    gold: '#9A6300', goldSoft: '#7A4E00', goldDim: 'rgba(154,99,0,0.12)', ink: '#FFFDF8',
    teal: '#17824A', tealDim: 'rgba(23,130,74,0.12)',
    rust: '#C9372C', rustDim: 'rgba(201,55,44,0.10)',
    blue: '#2F6FD6', blueDim: 'rgba(47,111,214,0.12)',
    sel: '#FFFFFF', selText: '#15130F', selBorder: '#C2490B' } },
  contrast: { id: 'contrast', name: 'Высокий контраст', dark: true, colors: {
    bg: '#000000', bgVignette: '#000000', panel: '#0A0A0A', panelAlt: '#141414', panelRaised: '#1C1C1C',
    border: '#6A6A6A', borderStrong: '#A8A8A8', hairline: '#4A4A4A',
    text: '#FFFFFF', muted: '#D6D6D6', faint: '#A8A8A8',
    paper: '#FFFFFF', paperText: '#000000', paperMuted: '#333333', paperRule: '#888888',
    gold: '#FFD23F', goldSoft: '#FFE485', goldDim: 'rgba(255,210,63,0.22)', ink: '#000000',
    teal: '#4DE0A8', tealDim: 'rgba(77,224,168,0.20)',
    rust: '#FF6B52', rustDim: 'rgba(255,107,82,0.20)',
    blue: '#7FC2FF', blueDim: 'rgba(127,194,255,0.20)',
    sel: '#FFFFFF', selText: '#000000', selBorder: '#FFFFFF' } },
};

/* Темы обучения (Путь, практика, профиль, учебник-справочник): светлая и яркая по
   умолчанию, тёмная — по выбору в профиле. В переключателе тем «Мира» их нет: там
   остаётся канцелярия. */
// цвета — из токенов дизайн-системы обучения (src/ds-tokens.js): бумага и тушь
THEMES.learn = { id: 'learn', name: 'Обучение', dark: false, learn: true, colors: appColors(DS_THEMES.paper) };
THEMES.learnDark = { id: 'learnDark', name: 'Обучение (тёмная)', dark: true, learn: true, colors: appColors(DS_THEMES.ink) };
// темы для переключателя в «Мире» и в партии — без тем обучения
export const WORLD_THEMES = Object.values(THEMES).filter((t) => !t.learn);

export const COLOR = { ...THEMES.chamber.colors, isDark: false };

export function applyTheme(id) {
  const t = THEMES[id] || THEMES.chamber;
  Object.assign(COLOR, t.colors, { isDark: t.dark });
  syncThemeColor(COLOR.bg);
}
/* Цвет строки браузера (meta theme-color) — фон действующей темы приложения (docs/mechanics.md, «Доступность»).
   Раньше он шёл за системой: при тёмной системе строка была тёмной, а обучение — светлым. */
export function syncThemeColor(color) {
  if (typeof document === 'undefined' || !color) return;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'theme-color'); document.head.appendChild(meta); }
  if (meta.getAttribute('content') !== color) meta.setAttribute('content', color);
}

// верхний свет на поверхностях: на тёмных темах — едва заметный, на светлой — молочный
const SHEEN = () => (COLOR.isDark ? { fill: 'rgba(255,255,255,0.03)', line: 'rgba(255,255,255,0.05)' } : { fill: 'rgba(255,255,255,0.55)', line: 'rgba(255,255,255,0.8)' });

/* PT Serif/PT Sans/PT Mono — единственное семейство на Google Fonts, спроектированное
   ParaType специально для кириллицы (программа «Общественные шрифты РФ»): в отличие
   от системных стеков или модных латинских гарнитур типа Fraunces/IBM Plex, здесь
   не будет незаметного отвала на Georgia для всего русского текста. Fragment Mono —
   акцентная цифирь для витринных KPI, к обычному тексту не применяется. */
export const FONT = {
  serif: "'PT Serif','Iowan Old Style','Palatino Linotype',Georgia,'Times New Roman',serif",
  sans: "'PT Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
  mono: "'PT Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace",
  numeral: "'Fragment Mono','PT Mono','SFMono-Regular',Consolas,Menlo,monospace",
};

/* Цвета темы — CSS-переменными на корне (--c-text, --c-muted, --c-gold…): новые
   стили пишутся через них и через служебные классы ниже, а не через style={{…}}
   с COLOR.x в каждом элементе. Смена темы — одна замена переменных. */
const kebab = (k) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const themeVars = () => Object.entries(COLOR).filter(([, v]) => typeof v === 'string').map(([k, v]) => `--c-${kebab(k)}:${v};`).join('');
/* Служебные классы для самых частых повторов оформления. Двойной селектор
   (.ems-root .x) — чтобы класс весил больше обычных правил кнопок и панелей и
   вёл себя как прежний inline-стиль. */
const UTILITY_CSS = `
  .ems-root .t-text { color: var(--c-text); } .ems-root .t-muted { color: var(--c-muted); } .ems-root .t-faint { color: var(--c-faint); }
  .ems-root .t-gold { color: var(--c-gold); } .ems-root .t-goldsoft { color: var(--c-gold-soft); } .ems-root .t-rust { color: var(--c-rust); }
  .ems-root .t-teal { color: var(--c-teal); }
  .ems-root .fs-12 { font-size: 12px; } .ems-root .fs-13 { font-size: 13px; } .ems-root .fs-14 { font-size: 14px; } .ems-root .fs-16 { font-size: 16px; }
  .ems-root .p-12 { padding: 12px; } .ems-root .p-13 { padding: 13px; } .ems-root .p-14 { padding: 14px; }
  .ems-root .shrink-0 { flex-shrink: 0; } .ems-root .nowrap { white-space: nowrap; } .ems-root .rel { position: relative; }
  .ems-root .va-1 { vertical-align: -1px; } .ems-root .va-2 { vertical-align: -2px; } .ems-root .mr-5 { margin-right: 5px; }
  .ems-root .row-between { display: flex; justify-content: space-between; gap: 8px; }
  .ems-root .col-12 { display: flex; flex-direction: column; gap: 12px; }
  .ems-root .note { font-size: 12px; color: var(--c-faint); margin-top: 5px; line-height: 1.4; }
  .ems-root .bar-track { flex: 1; height: 4px; border-radius: 2px; background: var(--c-border); overflow: hidden; }
`;

export const GlobalStyle = () => (
  <style>{`
    .ems-root { ${themeVars()} }
    ${UTILITY_CSS}
    .ems-root { color-scheme:${COLOR.isDark ? 'dark' : 'light'}; background:${COLOR.bg} radial-gradient(ellipse 1100px 620px at 50% -8%, ${COLOR.bgVignette} 0%, ${COLOR.bg} 70%); color:${COLOR.text}; font-family:${FONT.sans}; min-height:calc(100vh - var(--ems-notice-h, 0px)); }
    .ems-root * { box-sizing: border-box; }
    .ems-root :focus-visible { outline: 2px solid ${COLOR.goldSoft}; outline-offset: 2px; }
    /* заголовки — PT Sans (класс остался с прежним именем); засечки — только у газеты */
    .ems-serif { font-family:${FONT.sans}; }
    .ems-mono { font-family:${FONT.mono}; font-variant-numeric: tabular-nums; }
    .ems-numeral { font-family:${FONT.numeral}; font-variant-numeric: tabular-nums; }
    .ems-btn.ghost { background:transparent; border-color:transparent; color:${COLOR.faint}; box-shadow:none; }
    .ems-btn.ghost:hover { background:${COLOR.panelAlt}; border-color:${COLOR.border}; color:${COLOR.text}; box-shadow:none; }
    .ems-btn.secondary { background:transparent; border-color:${COLOR.border}; color:${COLOR.text}; }
    .ems-btn.secondary:hover { background:${COLOR.panelAlt}; border-color:${COLOR.borderStrong}; }
    /* Поверхности: мягкий верхний свет, тонкая светлая кромка сверху и глубокая,
       но рассеянная тень — панель лежит на столе, а не нарисована рамкой. */
    .ems-panel { background: linear-gradient(180deg, ${SHEEN().fill} 0%, rgba(0,0,0,0) 140px), ${COLOR.panel}; border:1px solid ${COLOR.border}; border-radius:10px;
      box-shadow: inset 0 1px 0 ${SHEEN().line}, 0 1px 2px rgba(0,0,0,0.10), 0 12px 28px -18px rgba(0,0,0,0.6); }
    .ems-panel-raised { background: linear-gradient(180deg, ${SHEEN().fill} 0%, rgba(0,0,0,0) 160px), ${COLOR.panelRaised}; border:1px solid ${COLOR.borderStrong}; border-radius:10px;
      box-shadow: inset 0 1px 0 ${SHEEN().line}, 0 2px 4px rgba(0,0,0,0.14), 0 18px 36px -16px rgba(0,0,0,0.6); }
    /* сегментированный переключатель: вкладки в одной «капсуле», выбранная — золотая таблетка */
    .ems-seg { display:inline-flex; gap:2px; padding:3px; border-radius:11px; background:${COLOR.bg}; border:1px solid ${COLOR.border};
      box-shadow: inset 0 1px 2px rgba(0,0,0,0.25); }
    .ems-seg > button { font-family:${FONT.sans}; border:none; background:transparent; color:${COLOR.muted}; border-radius:8px; padding:6px 12px; font-size:13px;
      display:inline-flex; align-items:center; justify-content:center; gap:6px; cursor:pointer; transition: background .15s, color .15s, box-shadow .15s; white-space:nowrap; }
    .ems-seg > button:hover { color:${COLOR.text}; background:${COLOR.panelAlt}; }
    /* Выбранное — нейтральной «поднятой» плашкой, не золотом: золото на экране
       остаётся только у главного действия («Завершить квартал», «Принять…»),
       иначе выбранный фильтр «5 лет» спорит с кнопкой хода. */
    .ems-seg > button[aria-pressed="true"] { background:${COLOR.sel}; color:${COLOR.selText}; font-weight:700; box-shadow: inset 0 0 0 1px ${COLOR.selBorder}, 0 1px 3px rgba(0,0,0,0.25); }
    /* плашка статуса в шапке: период, выборы, благополучие — одной карточкой */
    .ems-status { display:flex; align-items:center; gap:14px; padding:6px 14px; border-radius:12px; border:1px solid ${COLOR.border};
      background: linear-gradient(180deg, ${SHEEN().fill}, rgba(0,0,0,0)), ${COLOR.panelAlt}; box-shadow: inset 0 1px 0 ${SHEEN().line}; }
    .ems-status .sep { width:1px; align-self:stretch; background:${COLOR.hairline}; }
    /* свёрнутый блок кабинета — строка с названием и сводкой; развёрнутый получает
       язычок «свернуть» на нижней кромке */
    .ems-fold { width:100%; display:flex; align-items:center; gap:9px; padding:11px 14px; border-radius:10px; border:1px solid ${COLOR.border}; cursor:pointer;
      background: linear-gradient(180deg, ${SHEEN().fill}, rgba(0,0,0,0)), ${COLOR.panel}; color:${COLOR.text}; text-align:left; font-family:${FONT.sans};
      box-shadow: inset 0 1px 0 ${SHEEN().line}; transition: border-color .15s, background .15s; }
    .ems-fold:hover { border-color:${COLOR.borderStrong}; background:${COLOR.panelAlt}; }
    .ems-fold-close { position:absolute; left:50%; bottom:-10px; transform:translateX(-50%); z-index:2; display:inline-flex; align-items:center; gap:3px;
      font-family:${FONT.sans}; font-size:12px; padding:2px 10px; border-radius:999px; border:1px solid ${COLOR.border}; background:${COLOR.panelAlt}; color:${COLOR.faint}; cursor:pointer; }
    .ems-fold-close:hover { color:${COLOR.text}; border-color:${COLOR.borderStrong}; }
    .ems-eyebrow { font-family:${FONT.mono}; font-size:12px; letter-spacing:0.1em; text-transform:uppercase; color:${COLOR.faint}; }
    .ems-hr { height:1px; background:${COLOR.hairline}; border:none; margin:0; }
    .ems-btn { font-family:${FONT.sans}; cursor:pointer; border:1px solid ${COLOR.border}; background:${COLOR.panelAlt}; color:${COLOR.text}; padding:8px 14px; border-radius:8px; font-size:13px; transition:background .15s, border-color .15s, transform .1s, box-shadow .15s; user-select:none; -webkit-user-select:none;
      box-shadow: inset 0 1px 0 ${SHEEN().line}; }
    .ems-btn:hover { background:${COLOR.panelRaised}; border-color:${COLOR.borderStrong}; box-shadow: 0 3px 10px -4px rgba(0,0,0,0.35); }
    .ems-btn:active { transform: scale(0.98); }
    .ems-btn.primary { background: linear-gradient(180deg, ${COLOR.goldSoft} -40%, ${COLOR.gold} 60%); color:${COLOR.ink}; border-color:${COLOR.gold}; font-weight:600;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 16px -4px ${COLOR.gold}66; letter-spacing:0.01em; }
    .ems-btn.primary:hover { background:${COLOR.goldSoft}; border-color:${COLOR.goldSoft}; box-shadow: inset 0 1px 0 rgba(255,255,255,0.3), 0 6px 22px -4px ${COLOR.gold}88; }
    .ems-btn:disabled { opacity:0.4; cursor:not-allowed; transform:none; box-shadow:none; }
    .ems-slider { -webkit-appearance:none; width:100%; height:4px; background:${COLOR.border}; outline:none; border-radius:2px; }
    .ems-slider::-webkit-slider-thumb { -webkit-appearance:none; width:15px; height:15px; border-radius:50%; background:${COLOR.gold}; cursor:pointer; border:2.5px solid ${COLOR.bg}; box-shadow:0 0 0 1px ${COLOR.gold}; }
    .ems-slider::-moz-range-thumb { width:15px; height:15px; border-radius:50%; background:${COLOR.gold}; cursor:pointer; border:2.5px solid ${COLOR.bg}; box-shadow:0 0 0 1px ${COLOR.gold}; }
    .ems-scroll::-webkit-scrollbar { width:6px; height:6px; }
    .ems-scroll::-webkit-scrollbar-thumb { background:${COLOR.border}; border-radius:3px; }
    /* Полоса прокрутки самой страницы (не только внутренних панелей .ems-scroll):
       по умолчанию браузер рисует её светло-серой поверх тёмного фона — на тёмных
       темах это выглядит инородным светлым столбиком. Красим в цвет темы, тонкую
       и без трека, чтобы прокрутка не спорила с остальным интерфейсом. */
    html { scrollbar-width: thin; scrollbar-color: ${COLOR.border} transparent; }
    ::-webkit-scrollbar { width:8px; height:8px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background:${COLOR.border}; border-radius:4px; }
    ::-webkit-scrollbar-thumb:hover { background:${COLOR.borderStrong}; }
    .ems-tab { font-family:${FONT.sans}; border:none; background:transparent; line-height:1.3; padding:7px 12px; font-size:13px; cursor:pointer; border-radius:7px; color:${COLOR.muted}; white-space:nowrap; display:inline-flex; align-items:center; justify-content:center; gap:5px; transition:background .15s, color .15s, box-shadow .15s; user-select:none; -webkit-user-select:none; }
    .ems-tab:hover { color:${COLOR.text}; background:${COLOR.panelAlt}; }
    .ems-tab.active { color:${COLOR.selText}; background:${COLOR.sel}; font-weight:700; box-shadow: inset 0 0 0 1px ${COLOR.selBorder}; }
    .ems-tab.active:hover { background:${COLOR.sel}; color:${COLOR.selText}; }
    /* Ряд вкладок: на широком экране переносится на вторую строку — все вкладки
       видны сразу; на телефоне листается вбок, а правый край гаснет, чтобы было
       видно, что вкладки продолжаются. */
    .ems-tabrow { display:flex; flex-wrap:wrap; gap:2px; }
    @media (max-width: 640px) {
      .ems-tabrow { flex-wrap:nowrap; overflow-x:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; padding-right:24px;
        -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 36px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 36px), transparent); }
      .ems-tabrow::-webkit-scrollbar { display:none; }
      .ems-tabrow > * { flex-shrink:0; }
    }
    .ems-fade-in { animation: emsFade .35s ease; }
    @keyframes emsFade { from { opacity:0; transform:translateY(4px);} to { opacity:1; transform:translateY(0);} }
    .ems-toast-out { animation: emsToastOut .45s ease forwards; }
    @keyframes emsToastOut { from { opacity:1; transform:translateY(0) scale(1);} to { opacity:0; transform:translateY(10px) scale(0.96);} }
    .ems-confetti-piece { border-radius:1px; opacity:1; animation: emsConfettiBurst .85s cubic-bezier(.2,.7,.3,1) forwards; }
    @keyframes emsConfettiBurst { 0% { transform:translate(-50%,-50%) rotate(0deg); opacity:1; }
      100% { transform:translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot)); opacity:0; } }
    .ems-quarter-stamp { opacity:0; animation: emsStamp .85s cubic-bezier(.2,.75,.25,1) forwards; filter: drop-shadow(0 8px 22px rgba(0,0,0,0.45)); }
    @keyframes emsStamp { 0% { transform:scale(2.4) rotate(-10deg); opacity:0; } 20% { transform:scale(0.92) rotate(2deg); opacity:0.92; }
      32% { transform:scale(1) rotate(0deg); opacity:0.85; } 78% { opacity:0.55; } 100% { opacity:0; transform:scale(1.02) rotate(0deg); } }
    @media (prefers-reduced-motion: reduce) { .ems-fade-in, .ems-toast-out { animation:none; } .ems-confetti-piece, .ems-quarter-stamp { animation:none; display:none; } .ems-btn, .ems-tab { transition:none; } }

    /* --- «Витринные» приёмы: крупный заголовок экрана, интерактивные карточки,
       атмосферный фон — используются на входных экранах (меню, новая партия,
       обучение, сеть), а не в плотном игровом дашборде. --- */
    .ems-hero-bg { position: relative; z-index: 0; }
    .ems-hero-bg::before {
      content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none;
      background:
        radial-gradient(760px 460px at 12% -12%, ${COLOR.goldDim} 0%, transparent 62%),
        radial-gradient(640px 420px at 105% 8%, ${COLOR.tealDim} 0%, transparent 58%);
      opacity: 0.8;
    }
    .ems-hero-eyebrow { font-family: ${FONT.mono}; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: ${COLOR.gold}; }
    .ems-hero-title { font-family: ${FONT.serif}; font-size: 40px; font-weight: 600; letter-spacing: -0.015em; line-height: 1.14; margin: 12px 0 0;
      color: ${COLOR.text}; background: linear-gradient(180deg, ${COLOR.text} 0%, ${COLOR.muted} 145%);
      background-clip: text; -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .ems-hero-title.small { font-size: 27px; }
    @media (max-width: 480px) { .ems-hero-title { font-size: 30px; } .ems-hero-title.small { font-size: 22px; } }
    .ems-hero-rule { width: 88px; height: 3px; margin: 18px auto 0; border-radius: 2px;
      background: linear-gradient(90deg, transparent, ${COLOR.gold}, transparent); }
    .ems-hero-badge { display: inline-flex; align-items: center; gap: 7px; font-family: ${FONT.mono}; font-size: 12px; color: ${COLOR.muted};
      padding: 6px 13px; border: 1px solid ${COLOR.border}; border-radius: 999px; background: ${COLOR.panelAlt}; margin-top: 18px; }
    .ems-hero-lede { color: ${COLOR.muted}; font-size: 14px; margin: 16px auto 0; max-width: 560px; line-height: 1.65; }
    .ems-card-btn { position: relative; display: flex; align-items: center; gap: 15px; cursor: pointer;
      border-radius: 13px; border: 1px solid ${COLOR.border}; background: ${COLOR.panel};
      box-shadow: 0 1px 2px rgba(0,0,0,0.14), 0 12px 28px -16px rgba(0,0,0,0.55);
      transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease, background-color .18s ease;
      user-select: none; -webkit-user-select: none; }
    .ems-card-btn:hover, .ems-card-btn:focus-visible { border-color: ${COLOR.gold};
      background: ${COLOR.panelRaised}; box-shadow: 0 1px 2px rgba(0,0,0,0.18), 0 18px 36px -16px rgba(0,0,0,0.65); }
    .ems-card-btn:active { transform: translateY(0); }
    .ems-card-icon { width: 44px; height: 44px; border-radius: 13px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
      background: linear-gradient(150deg, ${COLOR.goldDim}, transparent); border: 1px solid ${COLOR.goldDim};
      transition: transform .18s ease, border-color .18s ease; }
    .ems-card-btn:hover .ems-card-icon { transform: scale(1.07) rotate(-2deg); border-color: ${COLOR.gold}; }
    .ems-card-chevron { transition: transform .18s ease; }
    .ems-card-btn:hover .ems-card-chevron { transform: translateX(3px) rotate(-90deg); }
    .ems-row-hover { border-radius: 9px !important; transition: background-color .15s ease, border-color .15s ease; user-select: none; -webkit-user-select: none; }
    .ems-row-hover:hover { background: ${COLOR.panelRaised} !important; border-color: ${COLOR.borderStrong} !important; }
    /* ссылка на учебник под рычагом: крестик — при наведении, на сенсорном экране — всегда */
    .ems-booklink { display: inline-flex; align-items: center; gap: 1px; }
    .ems-booklink-x { display: inline-grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: ${COLOR.faint}; cursor: pointer; opacity: 0; transition: opacity .15s; }
    .ems-booklink:hover .ems-booklink-x, .ems-booklink:focus-within .ems-booklink-x { opacity: 1; }
    .ems-booklink-x:hover { color: ${COLOR.text}; background: ${COLOR.panelAlt}; }
    @media (hover: none) { .ems-booklink-x { opacity: .75; } }
    .ems-theme-chip { display: inline-flex; align-items: center; gap: 7px; padding: 6px 13px 6px 9px; border-radius: 999px; font-size: 12px;
      cursor: pointer; transition: border-color .15s ease, background-color .15s ease, transform .15s ease; }
    .ems-theme-chip:hover { filter: brightness(1.05); }
    .ems-theme-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.2); }
    @media (prefers-reduced-motion: reduce) {
      .ems-card-btn, .ems-card-icon, .ems-card-chevron, .ems-theme-chip { transition: none !important; }
      .ems-card-btn:hover, .ems-card-btn:hover .ems-card-icon, .ems-card-btn:hover .ems-card-chevron { transform: none !important; }
    }
    .ems-grid { display:grid; grid-template-columns: 300px minmax(0,1fr) 300px; gap:14px; align-items:start; }
    @media (max-width: 1240px) { .ems-grid { grid-template-columns: 280px minmax(0,1fr); } }
    @media (max-width: 860px) { .ems-grid { grid-template-columns: minmax(0,1fr); padding: 12px !important; gap: 10px; } }
    @media (max-width: 860px) { .ems-hide-narrow { display: none !important; } }
    @media (max-width: 640px) { .ems-pad { padding-left: 10px !important; padding-right: 10px !important; } }
    /* ТЕЛЕФОН: текст партии — не мельче 14 px (docs/mechanics.md, «Доступность»; пункт владельца 13.11). Экран партии
       набран под ПК: почти весь текст — 12–13 px, заданные прямо в разметке; на телефоне всё, что мельче, поднимается
       до 14 px. Подписи внутри графиков (SVG) — часть рисунка и масштабируются с ним. */
    @media (max-width: 640px) {
      .ems-game :not(svg *)[style*="font-size: 11px"], .ems-game :not(svg *)[style*="font-size: 12px"], .ems-game :not(svg *)[style*="font-size: 13px"],
      .ems-game .fs-12, .ems-game .fs-13, .ems-game .note, .ems-game .ems-btn, .ems-game .ems-tab, .ems-game .ems-seg > button, .ems-game .ems-eyebrow,
      .ems-game .ems-kpi-label, .ems-game .ems-kpi-ctl button, .ems-game .ems-fold-close, .ems-game .ems-kpi-unit, .ems-game .ems-hero-eyebrow, .ems-game .ems-hero-badge, .ems-game .ems-pill,
      .ems-game .recharts-legend-item-text, .ems-game .recharts-tooltip-wrapper, .ems-game .recharts-tooltip-wrapper * { font-size: 14px !important; }
      .ems-game .ems-eyebrow, .ems-game .ems-hero-eyebrow { letter-spacing: 0.06em; }
    }
    .ems-col-hidden { display: none !important; }
    .ems-dense .ems-visual { display: none !important; }
    .ems-dense .ems-panel { padding-top: 9px !important; padding-bottom: 9px !important; }
    @keyframes emsSweep { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
    @keyframes emsBlink { 0%,45% { opacity: 1; } 55%,100% { opacity: 0.15; } }
    @keyframes emsShake { 0%,100% { transform: translate(0,0); } 20% { transform: translate(-2px,1px); }
      40% { transform: translate(2px,-1px); } 60% { transform: translate(-1px,-1px); } 80% { transform: translate(1px,1px); } }
    @keyframes emsFlash { 0% { opacity: 0.5; } 100% { opacity: 0; } }
    @keyframes emsBreathe { 0%,100% { opacity: var(--p, 0.12); } 50% { opacity: calc(var(--p, 0.12) * 2.4); } }
    .ems-blink { animation: emsBlink 1.1s steps(1) infinite; }
    .ems-shake { animation: emsShake 0.45s ease-in-out 2; }
    .ems-flash { animation: emsFlash 0.9s ease-out forwards; }
    .ems-breathe { animation: emsBreathe 4.2s ease-in-out infinite; }
    .ems-sweep { animation: emsSweep 3.2s linear infinite; }
    /* Терминал — две колонки одной фиксированной высоты, каждая со своей прокруткой.
       Иначе карточка инструмента растёт от журнала сделок и тянет вниз всю страницу,
       а список слева остаётся прежней высоты и под ним зияет пустое место. */
    .ems-terminal { display:grid; grid-template-columns: minmax(230px, 0.85fr) minmax(300px, 1.15fr);
      height: clamp(480px, 68vh, 760px); }
    .ems-terminal > * { min-height: 0; overflow-y: auto; }
    @media (max-width: 900px) {
      .ems-terminal { grid-template-columns: minmax(0,1fr); height: auto; }
      .ems-terminal > * { overflow-y: visible; }
      /* 320px оставлял на телефоне буквально три строки списка (заголовок с
         поиском и фильтрами занимает почти половину этого места) — список
         инструментов приходилось листать, чтобы просто увидеть, что вообще есть.
         58vh подняло это только до четырёх — на карточку и график места на
         телефоне и так хватает своей прокруткой, отдаём списку заметно больше. */
      .ems-terminal > :first-child { max-height: min(76vh, 660px); overflow-y: auto; }
    }
    .ems-market-grid { display:grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap:12px; }
    @media (max-width: 420px) { .ems-market-grid { grid-template-columns: minmax(0,1fr); } }
    @keyframes emsPulse { 0%,100% { opacity: var(--p, 0.2); } 50% { opacity: calc(var(--p, 0.2) * 2.1); } }
    .ems-pulse { animation: emsPulse 3.4s ease-in-out infinite; }
    @keyframes emsDiceRoll { 0% { transform: rotate(0deg) scale(1); } 25% { transform: rotate(-100deg) scale(1.1); } 50% { transform: rotate(140deg) scale(0.94); } 75% { transform: rotate(-60deg) scale(1.08); } 100% { transform: rotate(360deg) scale(1); } }
    .ems-dice-roll { animation: emsDiceRoll 0.55s cubic-bezier(.34,1.56,.64,1); }
    @keyframes emsCardDeal { 0% { opacity:0; transform: translate(-26px,-10px) rotate(-8deg) scale(0.85); } 100% { opacity:1; transform: translate(0,0) rotate(0deg) scale(1); } }
    .ems-card-deal { animation: emsCardDeal 0.3s cubic-bezier(.2,.8,.3,1.2) backwards; }
    @keyframes emsCardFlip { 0% { transform: rotateY(0deg); } 50% { transform: rotateY(92deg); } 100% { transform: rotateY(0deg); } }
    .ems-card-flip { animation: emsCardFlip 0.42s ease-in-out; }
    @keyframes emsWinPulse { 0% { box-shadow: 0 0 0 0 ${COLOR.teal}99; } 75% { box-shadow: 0 0 0 18px ${COLOR.teal}00; } 100% { box-shadow: 0 0 0 0 ${COLOR.teal}00; } }
    .ems-win-pulse { animation: emsWinPulse 1s ease-out; }
    @keyframes emsLosePulse { 0% { box-shadow: 0 0 0 0 ${COLOR.rust}99; } 75% { box-shadow: 0 0 0 14px ${COLOR.rust}00; } 100% { box-shadow: 0 0 0 0 ${COLOR.rust}00; } }
    .ems-lose-pulse { animation: emsLosePulse 0.7s ease-out; }
    @keyframes emsCoinPop { 0% { opacity:0; transform: translateY(6px) scale(0.7); } 55% { opacity:1; transform: translateY(-3px) scale(1.12); } 100% { opacity:1; transform: translateY(0) scale(1); } }
    .ems-coin-pop { animation: emsCoinPop 0.4s cubic-bezier(.2,.8,.3,1.3); }
    @keyframes emsReelBlur { 0%,100% { filter: blur(0); } 50% { filter: blur(2.5px); } }
    .ems-reel-spin { animation: emsReelBlur 0.11s linear infinite; }
    @keyframes emsWheelGlow { 0%,100% { box-shadow: 0 0 0 0 ${COLOR.goldDim}; } 50% { box-shadow: 0 0 22px 4px ${COLOR.goldDim}; } }
    .ems-wheel-idle { animation: emsWheelGlow 2.6s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .ems-dice-roll, .ems-card-deal, .ems-card-flip, .ems-win-pulse, .ems-lose-pulse, .ems-coin-pop, .ems-reel-spin, .ems-wheel-idle { animation: none !important; }
    }
    .ems-paper-cols { column-count: 2; }
    @media (max-width: 760px) { .ems-paper-cols { column-count: 1 !important; } }
    .ems-kpi-strip { display:grid; grid-template-columns: repeat(auto-fit, minmax(158px,1fr)); gap:10px; }
    .ems-kpi-cell.hero { grid-column: span 2; }
    .ems-kpi-ctl { position:absolute; top:3px; right:3px; display:flex; gap:1px; align-items:center; transition: opacity .15s; }
    .ems-kpi-ctl button { background:none; border:none; cursor:pointer; color:${COLOR.faint}; padding:4px 5px; line-height:1; font-size:12px; border-radius:5px; font-family:${FONT.sans}; display:inline-flex; }
    .ems-kpi-ctl button:hover { color:${COLOR.text}; background:${COLOR.panelAlt}; }
    @media (hover: hover) {
      .ems-kpi-cell .ems-kpi-ctl { opacity:0; }
      .ems-kpi-cell:hover .ems-kpi-ctl, .ems-kpi-cell:focus-within .ems-kpi-ctl, .ems-kpi-edit .ems-kpi-ctl { opacity:1; }
    }
    /* на сенсорном экране нет наведения: крестик «убрать» виден всегда, стрелки — только в режиме правки */
    @media (hover: none) {
      .ems-kpi-cell .ems-kpi-ctl { opacity:1; }
      .ems-kpi-strip:not(.ems-kpi-edit) .ems-kpi-ctl button:not(:last-child) { display:none; }
      .ems-kpi-ctl button { padding:6px 7px; }
      /* название не должно уходить под крестик */
      .ems-kpi-cell .ems-kpi-label { padding-right: 22px; }
    }
    /* На телефоне — три узкие плитки в ряд без спарклайнов: шесть показателей
       занимали весь первый экран, и до рычагов приходилось листать. */
    @media (max-width: 700px) {
      .ems-kpi-strip { grid-template-columns: repeat(3, minmax(0,1fr)); gap:8px; }
      .ems-kpi-cell.hero { grid-column: 1 / -1; }
      .ems-kpi-hint { display:none !important; }
      .ems-kpi-tile:not(.hero) { padding: 8px 8px 8px 11px !important; }
      .ems-kpi-tile:not(.hero) .ems-kpi-spark { display:none; }
      .ems-kpi-val { font-size: 17px !important; }
      .ems-kpi-hero-val { font-size: 28px !important; }
    }
    .ems-summary-sep { width:1px; height:16px; background:${COLOR.hairline}; }
    @media (max-width: 640px) { .ems-risk-track, .ems-summary-sep { display:none !important; } }
    /* Практика в курсе: на широком экране условие задачи слева, рабочие панели
       (рычаги, панель президента, лента новостей) справа — вместо одной длинной
       колонки посреди пустого экрана. На узком остаётся один столбец. */
    .ems-tut-cols { display:grid; grid-template-columns: 1fr; gap:0 20px; }
    @media (min-width: 1000px) { .ems-tut-cols { grid-template-columns: minmax(0,1fr) minmax(320px,0.95fr); } }
  `}</style>
);

// пятиконечная звезда: точки чередуют внешний/внутренний радиус через 36°,
// начиная сверху — обычная параметрическая формула геральдической звезды
export function starPath(cx, cy, rOuter, rInner) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = -Math.PI / 2 + i * (Math.PI / 5);
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

export const ROLE_ICON = { landmark: Landmark, coins: Coins, globe: Globe2, chart: TrendingUp, crown: Crown, factory: Factory };

/* Звук и саундтрек живут в src/audio/: tracks.js — пьесы и плейлисты, engine.js — движок. */

/* Ни одна полноэкранная модалка (газета, достижения, карточка результата,
   график реакции и т.д.) не закрывалась по Esc — только кликом мимо или по
   крестику, то есть только мышью/тапом. Один хук на все модалки разом. */
export function useEscapeClose(onClose) {
  React.useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
}

/* Общая логика для выпадающих панелей в шапке (звук, вид): не даёт двум
   открыться одновременно и накрыть друг друга, и считает позицию от кнопки
   через getBoundingClientRect + fixed — на телефоне, где шапка переносится
   на новую строку, обычный position:absolute+right:0 может унести панель
   за край экрана, потому что «правый край» отсчитывается не от кнопки. */
let dropdownActiveId = 0;

let dropdownSeq = 0;

const dropdownListeners = new Set();

export function useExclusiveDropdown(width) {
  const idRef = React.useRef(0);
  if (!idRef.current) idRef.current = ++dropdownSeq;
  const btnRef = React.useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, bottom: 'auto', left: 0, maxHeight: '80vh' });
  React.useEffect(() => {
    const onOther = () => { if (dropdownActiveId !== idRef.current) setOpen(false); };
    dropdownListeners.add(onOther);
    return () => dropdownListeners.delete(onOther);
  }, []);
  // Esc не закрывала ни одно из выпадающих меню на всей панели (звук, вид,
  // «⋯») — мышью/тапом мимо можно, с клавиатуры некуда деться, кроме Tab
  // через всё содержимое меню. Общий хук — общий фикс сразу для всех.
  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  /* Закрытие соседей нельзя делать внутри апдейтера setState: он выполняется в фазе
     рендера, и React ругается на setState в чужом компоненте. Считаем next заранее. */
  const toggle = () => {
    const next = !open;
    if (next) {
      dropdownActiveId = idRef.current;
      dropdownListeners.forEach((fn) => fn());
      // якорь — кнопка или её плашка (data-dd-anchor): панель над плашкой музыки, а не над кнопкой внутри неё
      const anchor = btnRef.current && (btnRef.current.closest('[data-dd-anchor]') || btnRef.current);
      const r = anchor && anchor.getBoundingClientRect();
      if (r) {
        const vw = window.innerWidth; const vh = window.innerHeight;
        const left = Math.max(8, Math.min(r.right - width, vw - width - 8));
        /* Панель не должна уезжать за нижний край экрана. На телефоне список
           саундтрека открывался вниз от кнопки, стоящей в нижней половине окна, и
           четыреста пикселей содержимого оказывались за пределами видимой части —
           до кнопок в нём было просто не добраться. Теперь: если снизу тесно,
           раскрываемся вверх, и в любом случае ограничиваем высоту экраном. */
        const below = vh - r.bottom - 14;
        const above = r.top - 14;
        const down = below >= 320 || below >= above;
        setPos(down
          ? { top: r.bottom + 6, bottom: 'auto', left, maxHeight: Math.max(180, below) }
          : { top: 'auto', bottom: Math.max(8, vh - r.top + 6), left, maxHeight: Math.max(180, above) });
      }
    }
    setOpen(next);
  };
  return { open, setOpen, toggle, btnRef, pos };
}

/* Проигрыватель (пункт владельца 15.11: «переделай управление музыкой, сделай современный, приятный дизайн, убери
   описание песен»): обложка цвета настроения с «эквалайзером», пока играет; круглые кнопки; плейлист строками;
   переключатели вместо «вкл/выкл». Цвет обложки — по настроению пьесы. */
/* Стили проигрывателя — функцией, а не строкой при загрузке: цвета COLOR меняются с темой (светлая и тёмная тема обучения,
   оформление «Мира»), а строка, собранная при загрузке модуля, навсегда оставалась светлой — в тёмной теме название пьесы
   и подписи переключателей были тёмными на тёмной панели (пункт владельца 16.11: «плашка музыки ужасно в тёмной теме»). */
export const playerCss = () => `
  /* ПРОИГРЫВАТЕЛЬ «Сейчас играет» (пункт владельца 18.11: «нормальный, дизайнерский, инновационный дизайн у проигрывателя»).
     Карточка с живым светом цвета настроения; в центре — диск-обложка, вокруг него — кольцо спектра НАСТОЯЩЕГО звука
     (анализатор на шине музыки, Audio.levels); под названием — полоса времени записи и «Далее»; настроения — плитками-миксами;
     музыка, звуки и громкость — нижней панелью. Шапка — ручка: панель перетаскивается и помнит место. */
  /* border-box: ширина и высота панели — вместе с полями; раньше поля прибавлялись к 320 px, и на телефоне панель вылезала
     за правый и верхний край (пункт владельца 24.11, п. 3: «проигрыватель под телефон вообще не сделан») */
  .mp { box-sizing: border-box; position: fixed; isolation: isolate; overflow-x: hidden; overflow-y: auto; padding: 10px 14px 14px; border-radius: 24px; color: ${COLOR.text};
    background-color: ${COLOR.panelRaised}; font-family: var(--ds-sans, sans-serif); scrollbar-width: none;
    box-shadow: 0 30px 60px -24px rgba(0,0,0,.5), 0 0 0 1px color-mix(in srgb, var(--mp) 26%, ${COLOR.border}); animation: mp-in .28s cubic-bezier(.2,.9,.3,1.2); }
  .mp::-webkit-scrollbar { display: none; }
  @keyframes mp-in { from { opacity: 0; transform: translateY(10px) scale(.97); } }
  .mp.out { animation: mp-out .2s cubic-bezier(.4,0,.8,.4) forwards; pointer-events: none; }
  /* закрытие без рывков (пункт владельца 28.11, п. 4: «проигрыватель всё ещё лагано закрывается»): панель — свой слой,
     её прозрачность и сдвиг считает видеокарта; размытые пятна света — тоже свои слои и на закрытии замирают; кольцо
     спектра на закрытии больше не перерисовывается каждый кадр (MusicViz run) */
  .mp { will-change: transform, opacity; }
  .mp-aura i { will-change: transform; }
  .mp.out .mp-aura i { animation-play-state: paused; }
  @keyframes mp-out { to { opacity: 0; transform: translateY(12px) scale(.96); } }
  .mp.dragging { box-shadow: 0 40px 70px -20px rgba(0,0,0,.6), 0 0 0 2px var(--mp); }
  /* телефон: панель во всю ширину над плашкой — выезжает снизу и уходит вниз; потянуть за шапку вниз — закрыть */
  .mp.sheet { animation: mp-sheet-in .3s cubic-bezier(.2,.9,.3,1); border-radius: 22px; }
  .mp.sheet .mp-head { touch-action: none; }
  .mp.sheet .mp-grab { width: 44px; }
  .mp.sheet.out { animation: mp-sheet-out .22s cubic-bezier(.4,0,.8,.4) forwards; }
  .mp.sheet.pulling { transition: none; animation: none; }
  @keyframes mp-sheet-in { from { opacity: 0; transform: translateY(36px); } }
  @keyframes mp-sheet-out { from { opacity: var(--mp-po, 1); transform: translateY(var(--mp-py, 0px)); } to { opacity: 0; transform: translateY(calc(var(--mp-py, 0px) + 48px)); } }
  /* живой свет: три размытых пятна цвета настроения медленно плывут за содержимым */
  .mp-aura { position: absolute; inset: 0; z-index: -1; overflow: hidden; border-radius: inherit; pointer-events: none; }
  .mp-aura i { position: absolute; width: 220px; height: 220px; border-radius: 50%; filter: blur(46px); opacity: .34; background: var(--mp); animation: mp-float 14s ease-in-out infinite alternate; }
  .mp-aura i:nth-child(1) { top: -90px; left: -60px; }
  .mp-aura i:nth-child(2) { top: 40px; right: -110px; background: var(--mp2); opacity: .26; animation-duration: 18s; animation-delay: -6s; }
  .mp-aura i:nth-child(3) { bottom: -120px; left: 30px; opacity: .14; animation-duration: 22s; animation-delay: -11s; }
  .mp:not(.playing) .mp-aura i { animation-play-state: paused; opacity: .16; }
  @keyframes mp-float { to { transform: translate(40px, 30px) scale(1.15); } }
  .mp-head { display: flex; align-items: center; gap: 8px; margin: 0 -4px 2px; padding: 6px 4px; cursor: grab; user-select: none; touch-action: none; border-radius: 12px; }
  .mp-head:active { cursor: grabbing; }
  .mp-grab { position: absolute; left: 50%; top: 6px; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: color-mix(in srgb, currentColor 22%, transparent); }
  .mp-head-t { flex: 1; min-width: 0; padding-top: 6px; font: 700 10.5px var(--ds-sans, sans-serif); letter-spacing: .14em; text-transform: uppercase; color: color-mix(in srgb, currentColor 55%, transparent); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mp-x { width: 32px; height: 32px; margin-top: 4px; border-radius: 50%; border: none; display: grid; place-items: center; cursor: pointer; color: inherit; background: color-mix(in srgb, currentColor 9%, ${COLOR.panelAlt}); transition: background .15s, transform .12s; }
  .mp-x:hover { background: color-mix(in srgb, currentColor 16%, ${COLOR.panelAlt}); } .mp-x:active { transform: scale(.9); }
  /* сцена: кольцо спектра и диск */
  .mp-stage { position: relative; width: 196px; height: 196px; margin: 2px auto 6px; display: grid; place-items: center; }
  .mp-viz { position: absolute; inset: 0; width: 100%; height: 100%; }
  .mp-cover { position: relative; width: 112px; height: 112px; border-radius: 50%; display: grid; place-items: center; color: #fff;
    background: radial-gradient(circle at 50% 50%, rgba(255,255,255,.95) 0 7px, transparent 8px),
      repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,.07) 0 1px, transparent 1px 4px),
      conic-gradient(from 210deg, var(--mp), var(--mp2), var(--mp));
    box-shadow: 0 16px 34px -12px color-mix(in srgb, var(--mp) 75%, #000), inset 0 0 0 3px rgba(255,255,255,.18); }
  .mp-cover.on { animation: mp-spin 9s linear infinite; }
  /* запись грузится: вокруг диска бежит дуга, под диском — «Загружаем…»; диск стоит */
  .mp-load { position: absolute; inset: 30px; display: grid; place-items: center; pointer-events: none; }
  .mp-load svg { position: absolute; inset: 0; width: 100%; height: 100%; animation: mp-spin 1.1s linear infinite; }
  .mp-load circle { fill: none; stroke: var(--mp); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 70 220; filter: drop-shadow(0 0 6px var(--mp)); }
  .mp-load span { position: absolute; bottom: -24px; font: 700 10.5px var(--ds-sans, sans-serif); letter-spacing: .12em; text-transform: uppercase; color: var(--mp); animation: mp-breathe 1.2s ease-in-out infinite alternate; }
  @keyframes mp-breathe { from { opacity: .45; } }
  .mp-cover::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: linear-gradient(135deg, rgba(255,255,255,.35), transparent 45%); pointer-events: none; }
  @keyframes mp-spin { to { transform: rotate(360deg); } }
  .mp-now { display: flex; align-items: center; gap: 10px; }
  .mp-now-t { flex: 1; min-width: 0; text-align: left; }
  .mp-title { font: 700 19px/1.2 var(--ds-head, var(--ds-sans, sans-serif)); color: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: -.01em; }
  .mp-title.in-next { animation: mp-in-r .35s ease-out; } .mp-title.in-prev { animation: mp-in-l .35s ease-out; }
  @keyframes mp-in-r { from { opacity: 0; transform: translateX(18px); } } @keyframes mp-in-l { from { opacity: 0; transform: translateX(-18px); } }
  .mp-meta { display: flex; gap: 6px; margin-top: 5px; flex-wrap: wrap; }
  .mp-chip { padding: 1px 9px; border-radius: 999px; font: 700 11px/19px var(--ds-sans, sans-serif); color: var(--mp); background: color-mix(in srgb, var(--mp) 15%, transparent); }
  .mp-chip.rec { color: ${COLOR.goldSoft}; background: none; box-shadow: inset 0 0 0 1px ${COLOR.gold}; }
  .mp-like { flex: none; width: 42px; height: 42px; border-radius: 50%; border: none; display: grid; place-items: center; cursor: pointer; background: color-mix(in srgb, currentColor 7%, transparent); color: inherit; transition: color .15s, transform .15s; }
  .mp-dislike.on { color: #5B6B8A !important; animation: mp-pop .4s cubic-bezier(.3,1.8,.5,1); }
  .mp-like:hover { transform: scale(1.06); } .mp-like:active { transform: scale(.86); } .mp-like.on { color: #E0457B; animation: mp-pop .4s cubic-bezier(.3,1.8,.5,1); }
  @keyframes mp-pop { 40% { transform: scale(1.25); } }
  /* время записи */
  .mp-time { margin: 12px 0 2px; }
  .mp-track { height: 5px; border-radius: 999px; background: color-mix(in srgb, currentColor 12%, transparent); overflow: hidden; }
  .mp-track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--mp2), var(--mp)); transition: width .5s linear; }
  .mp-time span { display: flex; justify-content: space-between; margin-top: 4px; font: 600 11px var(--ds-mono, monospace); color: color-mix(in srgb, currentColor 55%, transparent); font-variant-numeric: tabular-nums; }
  .mp-ctl { display: flex; align-items: center; justify-content: center; gap: 22px; margin: 10px 0 8px; }
  .mp-b { width: 46px; height: 46px; border-radius: 50%; border: none; display: grid; place-items: center; cursor: pointer; color: inherit; background: color-mix(in srgb, currentColor 8%, ${COLOR.panelAlt}); transition: transform .12s, background .15s; }
  .mp-b:hover { background: color-mix(in srgb, var(--mp) 18%, ${COLOR.panelAlt}); } .mp-b:active { transform: scale(.9); }
  .mp-b.main { width: 64px; height: 64px; color: #fff; background: radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--mp) 55%, #fff), var(--mp) 60%); box-shadow: 0 12px 26px -10px var(--mp), inset 0 -3px 0 rgba(0,0,0,.15); }
  .mp-b.main:hover { filter: brightness(1.06); }
  .mp-b.kick-next, .mp-b.kick-prev { animation: mp-ring .45s ease-out; } .mp-b.kick-next svg { animation: mp-nudge-r .4s cubic-bezier(.3,1.6,.5,1); } .mp-b.kick-prev svg { animation: mp-nudge-l .4s cubic-bezier(.3,1.6,.5,1); }
  @keyframes mp-ring { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--mp) 50%, transparent); } to { box-shadow: 0 0 0 14px transparent; } }
  @keyframes mp-nudge-r { 40% { transform: translateX(5px); } } @keyframes mp-nudge-l { 40% { transform: translateX(-5px); } }
  .mp-next { display: flex; align-items: center; gap: 8px; padding: 8px 10px; margin: 0 0 10px; border-radius: 14px; background: color-mix(in srgb, currentColor 5%, transparent); font-size: 12.5px; color: color-mix(in srgb, currentColor 70%, transparent); }
  .mp-next b { color: inherit; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .mp-next em { font-style: normal; font: 700 10px var(--ds-sans, sans-serif); letter-spacing: .1em; text-transform: uppercase; color: var(--mp); flex: none; }
  .mp-list { max-height: 150px; overflow-y: auto; margin: 0 -4px 10px; display: flex; flex-direction: column; gap: 2px; }
  .mp-row { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: none; border-radius: 12px; background: none; cursor: pointer; text-align: left; font: 500 13px var(--ds-sans, sans-serif); color: inherit; opacity: .78; }
  .mp-row:hover { background: color-mix(in srgb, currentColor 6%, transparent); opacity: 1; } .mp-row.cur { opacity: 1; font-weight: 700; background: color-mix(in srgb, var(--mp) 14%, transparent); }
  .mp-dot { width: 14px; flex: none; display: grid; place-items: center; } .mp-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mp-rec { font-size: 9px; color: ${COLOR.gold}; }
  .mp-eq { display: flex; align-items: flex-end; gap: 2px; height: 12px; } .mp-eq i { width: 3px; height: 12px; border-radius: 2px; background: var(--mp); transform-origin: bottom; animation: mp-eq 1s ease-in-out infinite alternate; }
  .mp-eq i:nth-child(2) { animation-delay: -.4s; } .mp-eq i:nth-child(3) { animation-delay: -.7s; }
  @keyframes mp-eq { 0% { transform: scaleY(.25) } 100% { transform: scaleY(1) } }
  /* «Что играть» — плитки-миксы */
  .mp-what { display: block; margin: 2px 0 8px; color: inherit; }
  .mp-what-t { display: block; font: 700 10.5px var(--ds-sans, sans-serif); letter-spacing: .14em; text-transform: uppercase; color: color-mix(in srgb, currentColor 55%, transparent); margin-bottom: 7px; }
  .mp-moods { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .mp-mood { position: relative; display: flex; flex-direction: column; justify-content: flex-end; min-height: 54px; padding: 6px 7px; border-radius: 14px; border: 0; cursor: pointer; text-align: left; overflow: hidden;
    color: #fff; font: 700 10.5px/1.15 var(--ds-sans, sans-serif); letter-spacing: -.01em; overflow-wrap: anywhere; text-shadow: 0 1px 2px rgba(0,0,0,.35);
    background: linear-gradient(150deg, color-mix(in srgb, var(--m) 70%, #fff) -20%, var(--m) 55%, color-mix(in srgb, var(--m) 60%, #000) 130%); transition: transform .14s, box-shadow .2s, filter .2s; }
  .mp-mood i { position: absolute; top: 6px; right: 6px; width: 16px; height: 16px; border-radius: 50%; background: rgba(255,255,255,.22); display: grid; place-items: center; }
  .mp-mood:hover { filter: saturate(1.15); } .mp-mood:active { transform: scale(.95); }
  .mp-mood[aria-checked="true"] { box-shadow: 0 0 0 2px ${COLOR.panelRaised}, 0 0 0 4px var(--m), 0 10px 20px -10px var(--m); }
  .mp-mood[aria-checked="true"] i { background: #fff; } .mp-mood[aria-checked="true"] i::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--m); }
  .mp-hint { font-size: 12px; color: color-mix(in srgb, currentColor 62%, transparent); margin: 0 0 10px; line-height: 1.4; }
  /* нижняя панель: музыка, звуки, громкость */
  .mp-foot { padding: 8px 12px 10px; border-radius: 16px; background: color-mix(in srgb, currentColor 5%, transparent); }
  .mp-sw-row { display: flex; align-items: center; gap: 9px; padding: 5px 0; font: 600 13px var(--ds-sans, sans-serif); color: inherit; }
  .mp-sw-row > svg { opacity: .55; } .mp-sw-row > svg.on { opacity: 1; color: var(--mp); } .mp-sw-row > span { flex: 1; }
  .mp-sw { position: relative; width: 44px; height: 26px; border-radius: 999px; border: none; padding: 0; cursor: pointer; background: color-mix(in srgb, currentColor 18%, transparent); transition: background .2s; }
  .mp-sw.on { background: var(--mp); }
  .mp-sw i { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3); transition: transform .22s cubic-bezier(.3,1.4,.5,1); }
  .mp-sw.on i { transform: translateX(18px); }
  .mp-sw-t { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .mp-vol { display: flex; align-items: center; gap: 9px; margin-top: 4px; color: color-mix(in srgb, currentColor 60%, transparent); }
  .mp-range { flex: 1; -webkit-appearance: none; appearance: none; height: 6px; border-radius: 999px; outline-offset: 4px;
    background: linear-gradient(90deg, var(--mp2), var(--mp) var(--v), color-mix(in srgb, currentColor 16%, transparent) var(--v)); }
  .mp-range::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px var(--mp), 0 2px 5px rgba(0,0,0,.35); cursor: pointer; }
  .mp-range::-moz-range-thumb { width: 14px; height: 14px; border: 3px solid var(--mp); border-radius: 50%; background: #fff; cursor: pointer; }
  /* в теме урока — её поверхность, акцент и шрифт */
  [data-skin="exchange"] .mp { --mp: #19C37D !important; --mp2: #0E7A4C !important; background-color: #06140D; color: #C9F7DA; font-family: var(--ds-mono, monospace); box-shadow: 0 0 0 1px #1E5A3E, 0 30px 60px -24px #000; border-radius: 10px; }
  [data-skin="aurora"] .mp { --mp: #2BE3A0 !important; --mp2: #6A5BFF !important; background-color: #0E1440; color: #E8ECFF; box-shadow: 0 0 0 1px rgba(140,200,255,.25), 0 30px 60px -24px #000; }
  [data-skin="aurora"] .mp-aura i { opacity: .5; }
  [data-skin="blueprint"] .mp { --mp: #FFD166 !important; --mp2: #6FB4FF !important; background-color: #123E70; color: #EAF2FF; border-radius: 6px; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.55), 0 30px 60px -24px #000; font-family: var(--ds-mono, monospace);
    background-image: linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px); background-size: 16px 16px; }
  [data-skin="blueprint"] .mp-b.main { color: #123E70; }
  [data-skin="mint"] .mp { --mp: #9A7413 !important; --mp2: #C9A24A !important; background-color: #FFF8E6; color: #3B2F1A; box-shadow: inset 0 0 0 2px #D9C48F, inset 0 0 0 5px #FFF8E6, inset 0 0 0 6px #D9C48F, 0 30px 60px -24px rgba(60,40,10,.4); }
  [data-skin="mint"] .mp .mp-title { font-family: var(--ds-head, serif); }
  :is([data-skin="exchange"], [data-skin="aurora"], [data-skin="blueprint"]) .mp :is(.mp-b:not(.main), .mp-x) { background: rgba(255,255,255,.09); }
  [data-skin] .mp .mp-mood[aria-checked="true"] { box-shadow: 0 0 0 2px rgba(0,0,0,.3), 0 0 0 4px var(--m); }
  @media (prefers-reduced-motion: reduce) { .mp, .mp.out, .mp.sheet, .mp.sheet.out, .mp-aura i, .mp-cover.on, .mp-load svg, .mp-load span, .mp-eq i, .mp-like.on, .mp-title, .mp-b, .mp-b svg { animation: none !important; } .mp-sw i, .mp-track i { transition: none; } }
`;

// лайки и дизлайки пьес — движку сразу (он сам их держит до загрузки, не загружаясь)
Audio.setLikes(musicLikes());
Audio.setDislikes(musicDislikes());
/* кольцо спектра вокруг диска: полосы по кругу, длина — громкость полосы частот того, что звучит сейчас (Audio.levels);
   на паузе — тихое «дыхание»; при «Уменьшить движение» — неподвижное кольцо. data-live — шёл ли живой звук (для проверки) */
function MusicViz({ on, run = true }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1); const S = 196;
    cv.width = S * dpr; cv.height = S * dpr;
    const g = cv.getContext('2d'); if (!g) return undefined;
    const tint = getComputedStyle(cv).getPropertyValue('--mp').trim() || '#3E7C6B';
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = 56; const prev = Array.from({ length: N }, () => 0); let raf = 0; let t0 = performance.now(); let live = false;
    const draw = (t) => {
      const lv = on ? Audio.levels(N) : null;
      if (lv && lv.some((x) => x > 0.02) && !live) { live = true; cv.setAttribute('data-live', 'true'); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
      const c = S / 2; const r0 = 64;
      const bass = lv ? (lv[0] + lv[1] + lv[2]) / 3 : 0;
      // свечение за диском — дышит от низов
      const glow = g.createRadialGradient(c, c, r0 - 8, c, c, r0 + 34);
      glow.addColorStop(0, `color-mix(in srgb, ${tint} ${Math.round(18 + bass * 40)}%, transparent)`); glow.addColorStop(1, 'transparent');
      g.fillStyle = glow; g.beginPath(); g.arc(c, c, r0 + 34, 0, Math.PI * 2); g.fill();
      g.lineCap = 'round'; g.strokeStyle = tint;
      for (let i = 0; i < N; i += 1) {
        // зеркально: низы сверху, верхние частоты сходятся внизу с обеих сторон
        const k = i < N / 2 ? i : N - 1 - i;
        const idle = 0.08 + 0.05 * Math.sin((t - t0) / 700 + i * 0.5);
        const target = lv ? Math.max(0.05, lv[Math.min(N - 1, k * 2)]) : still ? 0.1 : idle;
        prev[i] += (target - prev[i]) * 0.35;
        const len = 3 + prev[i] * 28;
        const a = (i / N) * Math.PI * 2 - Math.PI / 2;
        g.globalAlpha = 0.45 + prev[i] * 0.55; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * (r0 + len), c + Math.sin(a) * (r0 + len)); g.stroke();
      }
      g.globalAlpha = 1;
      if (!still && run) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [on, run]);
  return <canvas ref={ref} className="mp-viz" data-testid="music-viz" aria-hidden="true" />;
}
// время записи: прошло и осталось; у синтеза длительности нет — полосы нет
const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function MusicTime({ np }) {
  const [, tick] = useState(0);
  React.useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(id); }, []);
  const cur = Audio.nowPlaying();
  const d = cur.duration || np.duration;
  if (!d) return null;
  const p = Math.min(d, cur.position || 0);
  return (
    <div className="mp-time" data-testid="music-progress" data-pos={p.toFixed(1)}>
      <div className="mp-track"><i style={{ width: `${(p / d) * 100}%` }} /></div>
      <span><b>{mmss(p)}</b><b>−{mmss(Math.max(0, d - p))}</b></span>
    </div>
  );
}

/* «Волна» играет в учебнике; в партии музыка снова следует за экономикой (docs/mechanics.md, «Музыка») */
/* микс обучения после перезагрузки — тот, что выбрали (ds-tokens learnMix); пропал из списка (пластинку вернули, классики
   нет) — «Волна» */
export const learnMixNow = () => { const m = learnMix(); const meta = Audio.meta && Audio.meta(); return m !== 'wave' && meta && meta.MOOD_LABEL && !meta.MOOD_LABEL[m] ? 'wave' : m; };
export const leaveWave = () => { if (Audio.loaded() && Audio.nowPlaying().locked === 'wave') Audio.setPlaylist(null); };

/* wave — экран без экономики (учебник): вместо «По режиму экономики» — «Волна», пьесы сами сменяют друг друга;
   buttonStyle — кнопка под соседей (в учебнике — круглая, высотой с кнопки размера текста) */
/* learn — панель внутри обучения: музыка и звуки — настройки обучения (как в профиле), а не «Мира» */
/* icon, label, testid — своя кнопка открытия (мини-плашка музыки разворачивает проигрыватель стрелкой «вверх»,
   в уроке — круглая кнопка в шапке) */
export function AudioControls({ wave = false, buttonStyle = null, learn = false, icon = null, label = 'Музыка и звуки', testid = 'music-btn', className = 'ems-btn' }) {
  // телефон (узкий экран): панель — во всю ширину над плашкой, без перетаскивания вбок
  const sheet = typeof window !== 'undefined' && window.innerWidth <= 560;
  const DD_WIDTH = typeof window !== 'undefined' ? (sheet ? window.innerWidth - 16 : Math.min(320, window.innerWidth - 16)) : 320;
  // анимация переключения: «вперёд» / «назад» вздрагивают, название въезжает с той стороны (пункт владельца 16.11)
  const [kick, setKick] = useState(null);
  const kickRef = React.useRef(0);
  const doKick = (dir) => { setKick(dir); window.clearTimeout(kickRef.current); kickRef.current = window.setTimeout(() => setKick(null), 450); };
  const { open, setOpen, toggle, btnRef, pos } = useExclusiveDropdown(DD_WIDTH);
  /* закрытие — тоже с анимацией (пункт владельца 21.11, п. 4: «нет анимации у закрытия проигрывателя»): панель ещё 200 мс
     на экране и уходит так же, как пришла, — вниз и в прозрачность; «Уменьшить движение» — сразу */
  /* вспышка на закрытии (пункт владельца 30.11, п. 4: «затухает, на долю секунды вспыхивает и снова затухает»): в кадре,
     где open уже false, а leaving ещё не true, панель снималась и тут же ставилась заново — с полной яркостью; теперь в
     этом кадре её держит wasOpen (ref обновляется после отрисовки), и уход идёт на том же элементе. Смахнули вниз на
     телефоне — уход начинается оттуда, где панель отпустили (--mp-py, --mp-po), а не с полной яркости на месте */
  const [leaving, setLeaving] = useState(false);
  const [, bump] = useState(0);
  const wasOpen = React.useRef(open);
  const lastPull = React.useRef(0);
  React.useEffect(() => {
    const was = wasOpen.current; wasOpen.current = open;
    if (open) { setLeaving(false); lastPull.current = 0; return undefined; }
    if (!was) return undefined;
    const calm = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) { bump((n) => n + 1); return undefined; }
    setLeaving(true);
    const t = window.setTimeout(() => { setLeaving(false); lastPull.current = 0; }, 230);
    return () => window.clearTimeout(t);
  }, [open]);
  const mounted = open || leaving || wasOpen.current;
  /* панель — в портале на body: внутри плашки музыки и шапки урока есть transform, и position: fixed считался бы от них
     (на телефоне панель уезжала за верх экрана). Тема урока и шрифты переезжают с кнопки на обёртку портала */
  const portalTarget = typeof document !== 'undefined' ? document.body : null;
  const [host, setHost] = useState({ skin: null, vars: {} });
  React.useEffect(() => {
    if (!open || !btnRef.current) return;
    const b = btnRef.current; const cs = getComputedStyle(b);
    const vars = {}; ['--ds-sans', '--ds-head', '--ds-mono'].forEach((k) => { const v = cs.getPropertyValue(k).trim(); if (v) vars[k] = v; });
    const sk = b.closest('[data-skin]');
    setHost({ skin: sk ? sk.getAttribute('data-skin') : null, vars });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // перетаскивание за шапку: место помнит устройство (ems-mp-pos); двойной щелчок по шапке — обратно к кнопке
  const [drag, setDrag] = useState(null);
  const [dragging, setDragging] = useState(false);
  const panelRef = React.useRef(null);
  const clampPos = (p) => ({ left: Math.max(4, Math.min(window.innerWidth - DD_WIDTH - 4, p.left)), top: Math.max(4, Math.min(window.innerHeight - 120, p.top)) });
  React.useEffect(() => {
    if (!open) return;
    try { const v = JSON.parse(localStorage.getItem('ems-mp-pos') || 'null'); setDrag(v && Number.isFinite(v.left) && Number.isFinite(v.top) ? clampPos(v) : null); } catch { setDrag(null); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const resetDrag = () => { setDrag(null); try { localStorage.removeItem('ems-mp-pos'); } catch { /* нет хранилища */ } };
  const lastDown = React.useRef(0);
  const [pull, setPull] = useState(0);
  const startDrag = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest && e.target.closest('button, input, select, textarea, a, label, [role="slider"]')) return;
    // телефон: шапку тянут вниз — панель едет за пальцем; дальше 70 px — закрыть, иначе вернуться на место
    if (sheet) {
      const y0 = e.clientY; let dy = 0;
      const move = (ev) => { dy = Math.max(0, ev.clientY - y0); setPull(dy); };
      const up = () => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (dy > 70) { lastPull.current = dy; Audio.play('click'); setOpen(false); }
        setPull(0);
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      e.preventDefault();
      return;
    }
    // двойное касание или щелчок по шапке — панель обратно к кнопке
    const t = Date.now(); if (t - lastDown.current < 350) { lastDown.current = 0; resetDrag(); return; } lastDown.current = t;
    const r = panelRef.current && panelRef.current.getBoundingClientRect(); if (!r) return;
    const dx = e.clientX - r.left; const dy = e.clientY - r.top;
    let last = null;
    setDragging(true);
    const move = (ev) => { last = clampPos({ left: ev.clientX - dx, top: ev.clientY - dy }); setDrag(last); };
    const up = () => {
      setDragging(false);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (last) { try { localStorage.setItem('ems-mp-pos', JSON.stringify(last)); } catch { /* нет хранилища */ } }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    e.preventDefault();
  };
  // музыку, звуки и громкость читаем из движка при каждом рисовании: их ставит и экран
  // (настройки «Мира» и обучения после перезагрузки), не только эта панель
  const [, forceRender] = useState(0);
  const { music, sfx, volume: vol } = Audio.opts;
  const setMusic = () => forceRender((n) => n + 1); const setSfx = setMusic; const setVol = setMusic;
  React.useEffect(() => Audio.onChange(() => forceRender((n) => n + 1)), []);
  const anyOn = music || sfx;
  const np = Audio.nowPlaying();
  /* в обучении играет «Волна»: пока экран её не выбрал (проигрыватель открыли до того, как музыка заиграла), панель всё
     равно — «Волна», без плейлиста (пункт владельца 18.11: «первый раз открываешь — показывает плейлист») */
  const waveNow = wave && (!np.locked || np.locked === 'wave');
  // место, куда панель перетащили на ПК, на телефоне не действует: там она всегда во всю ширину над плашкой
  const dragPos = sheet ? null : drag;
  React.useEffect(() => { if (open && wave && Audio.loaded() && !Audio.nowPlaying().locked) Audio.setPlaylist(learnMixNow()); }, [open, wave]);
  const list = waveNow ? [] : Audio.playlist();
  // названия настроений приезжают вместе с движком (см. audio/lazy.js)
  const { MOOD_LABEL = {}, TRACKS: TRACK_META = {} } = Audio.meta() || {};
  const TRACK_NAMES = Object.fromEntries(Object.entries(TRACK_META).map(([id, t]) => [id, t.name]));
  const moods = [wave ? ['wave', 'Волна'] : ['auto', 'По режиму экономики'], ['calm', MOOD_LABEL.calm], ['boom', MOOD_LABEL.boom],
    ['slump', MOOD_LABEL.slump], ['stag', MOOD_LABEL.stag], ['crisis', MOOD_LABEL.crisis], ['frost', MOOD_LABEL.frost], ['war', MOOD_LABEL.war],
    // купленные пластинки лавки — свой микс (в обучении)
    ...(learn && Audio.records().length ? [['records', MOOD_LABEL.records || 'Пластинки']] : []),
    // классика из общественного достояния — микс для всех (src/audio/classics.js)
    ...(learn && Object.values(TRACK_META).some((t) => t.classic) ? [['classics', MOOD_LABEL.classics || 'Классика']] : [])];
  return (
    <div style={{ position: 'relative' }}>
      <button ref={btnRef} className={className} style={{ padding: '7px 9px', minWidth: 44, minHeight: 44, display: 'inline-grid', placeItems: 'center', ...buttonStyle }} title={`Музыка: ${np.name}`} data-testid={testid} aria-label={label}
        aria-expanded={open} onClick={() => { Audio.prime(); Audio.play('click'); toggle(); }}>
        {icon ? React.createElement(icon, { size: 17, 'aria-hidden': true }) : anyOn ? <Volume2 size={14} /> : <VolumeX size={14} color={COLOR.faint} />}
      </button>
      {mounted && portalTarget && createPortal(
        <div className="mp-portal" data-skin={host.skin || undefined} style={host.vars}>
        <div ref={panelRef} className={`mp${sheet ? ' sheet' : ''}${pull ? ' pulling' : ''}${dragging ? ' dragging' : ''}${music ? ' playing' : ''}${!open ? ' out' : ''}`} data-sheet={sheet ? 'true' : undefined} data-testid={open ? 'music-panel' : 'music-panel-out'} data-closing={!open ? 'true' : undefined} data-moved={dragPos ? 'true' : 'false'} role="dialog" aria-label="Сейчас играет"
          style={{ top: dragPos ? dragPos.top : pos.top, bottom: dragPos ? 'auto' : pos.bottom, left: dragPos ? dragPos.left : pos.left, width: DD_WIDTH, zIndex: 1300, maxHeight: dragPos ? `calc(100vh - ${Math.round(dragPos.top) + 8}px)` : pos.maxHeight,
            ...(pull ? { transform: `translateY(${pull}px)`, opacity: Math.max(0.4, 1 - pull / 260) } : null),
            ...(!open && lastPull.current ? { '--mp-py': `${lastPull.current}px`, '--mp-po': Math.max(0.4, 1 - lastPull.current / 260) } : null),
            '--mp': MOOD_TINT[np.mood] || MOOD_TINT.calm, '--mp2': `color-mix(in srgb, ${MOOD_TINT[np.mood] || MOOD_TINT.calm} 55%, #6A5BFF)` }}>
          <style>{playerCss()}</style>
          <div className="mp-aura" aria-hidden="true"><i /><i /><i /></div>
          <div className="mp-head" data-testid="music-drag" title="Перетащите, чтобы подвинуть; двойной щелчок — на место" onPointerDown={startDrag}>
            <span className="mp-grab" aria-hidden="true" />
            <span className="mp-head-t">Сейчас играет{waveNow ? ' · «Волна»' : ''}</span>
            {/* на телефоне «ткнуть мимо» — не очевидный способ закрыть панель */}
            <button className="mp-x" aria-label="Закрыть" onClick={() => { Audio.play('click'); setOpen(false); }}><X size={15} /></button>
          </div>
          {/* диск-обложка и кольцо спектра того, что звучит (Audio.levels) */}
          <div className="mp-stage">
            <MusicViz on={music && !!np.playing} run={open} />
            {/* диск крутится, только пока музыка правда звучит; грузится запись — бегущее кольцо и «Загружаем…» */}
            <div className={`mp-cover${music && np.playing ? ' on' : ''}`} aria-hidden="true" data-testid="music-cover" data-spin={String(!!(music && np.playing))} />
            {music && np.loading && <div className="mp-load" data-testid="music-loading" aria-live="polite"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg><span>Загружаем…</span></div>}
          </div>
          {/* название и настроение; описаний пьес нет (пункт владельца 15.11: «убери описание песен») */}
          <div className="mp-now" data-testid="music-now" data-track={np.id || ''} data-next={np.next || ''} data-file={String(!!np.file)}>
            <div className="mp-now-t">
              <div className={`mp-title${kick ? ` in-${kick}` : ''}`} key={np.id || 'none'} data-testid="music-title">{np.name}</div>
              <div className="mp-meta">
                {np.moodLabel && <span className="mp-chip">{np.moodLabel}</span>}
                {/* звучит запись из public/music, а не синтез (docs/mechanics.md, «Музыка: записи вместо синтеза») */}
                {np.file && <span className="mp-chip rec" data-testid="music-file">запись</span>}
              </div>
            </div>
            {/* лайк: «Волна» ставит пьесу чаще (пункт владельца 16.11) */}
            {np.id && (
              <button className={`mp-like${np.liked ? ' on' : ''}`} aria-pressed={!!np.liked} aria-label={np.liked ? 'Убрать лайк' : 'Нравится — чаще в «Волне»'} data-testid="music-like"
                onClick={() => { Audio.play('tick'); Audio.setLikes(toggleMusicLike(np.id)); Audio.setDislikes(musicDislikes()); }}><Heart size={19} fill={np.liked ? 'currentColor' : 'none'} /></button>
            )}
            {/* дизлайк (пункт владельца 21.11, п. 3): «Волна» эту пьесу больше не ставит; поставили на звучащую — сразу следующая */}
            {np.id && (
              <button className={`mp-like mp-dislike${np.disliked ? ' on' : ''}`} aria-pressed={!!np.disliked} aria-label={np.disliked ? 'Убрать дизлайк' : 'Не нравится — «Волна» больше не поставит'} data-testid="music-dislike"
                onClick={() => { Audio.play('tick'); const on = !np.disliked; Audio.setDislikes(toggleMusicDislike(np.id)); Audio.setLikes(musicLikes()); if (on && music) { doKick('next'); Audio.skip(true); } }}><ThumbsDown size={19} fill={np.disliked ? 'currentColor' : 'none'} /></button>
            )}
          </div>
          <MusicTime np={np} />
          <div className="mp-ctl">
            <button className={`mp-b${kick === 'prev' ? ' kick-prev' : ''}`} aria-label="Предыдущая пьеса" data-testid="music-prev" data-kick={kick === 'prev' ? 'true' : undefined} onClick={() => { Audio.play('tick'); doKick('prev'); Audio.skip(false); }}><SkipBack size={18} fill="currentColor" /></button>
            <button className="mp-b main" aria-label={music ? 'Пауза' : 'Играть'} data-testid="music-play"
              onClick={() => { const v = !music; if (learn && !v) setMusicPaused({ id: np.id, offset: np.position }); Audio.setMusic(v); if (learn) setLearnMusic(v); else setWorldMusic(v); setMusic(v); }}>{music ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" style={{ marginLeft: 3 }} />}</button>
            <button className={`mp-b${kick === 'next' ? ' kick-next' : ''}`} aria-label="Следующая пьеса" data-testid="music-next" data-kick={kick === 'next' ? 'true' : undefined} onClick={() => { Audio.play('tick'); doKick('next'); Audio.skip(true); }}><SkipForward size={18} fill="currentColor" /></button>
          </div>
          {np.next && TRACK_NAMES[np.next] && <div className="mp-next" data-testid="music-upnext"><em>Далее</em><b>{TRACK_NAMES[np.next]}</b></div>}
          {list.length > 1 && (
            <div className="mp-list ems-scroll" role="list" aria-label="Плейлист">
              {list.map((x) => (
                <button key={x.id} role="listitem" className={`mp-row${x.current ? ' cur' : ''}`} data-testid="music-row" data-track={x.id} onClick={() => { Audio.play('tick'); Audio.playTrack(x.id); }}>
                  <span className="mp-dot" aria-hidden="true">{x.current ? <span className="mp-eq"><i /><i /><i /></span> : null}</span>
                  <span className="mp-name">{x.name}</span>
                  {x.file && <span className="mp-rec" title="запись">●</span>}
                </button>
              ))}
            </div>
          )}
          {/* «Заставок событий» и справки о числе пьес в панели нет: заставки звучат в партии сами (пункт владельца 08.11) */}
          <div className="mp-what" role="radiogroup" aria-label="Что играть" data-testid="music-what" data-value={waveNow ? 'wave' : np.locked || 'auto'}>
            <span className="mp-what-t">Что играть</span>
            <div className="mp-moods">
              {moods.map(([id, label]) => {
                const cur = (waveNow ? 'wave' : np.locked || 'auto') === id;
                return (
                  <button key={id} type="button" role="radio" aria-checked={cur} className="mp-mood" data-testid="music-mood" data-mood={id} style={{ '--m': MOOD_TINT[id] || MOOD_TINT.calm }}
                    onClick={() => { Audio.play('tab'); Audio.setPlaylist(id === 'auto' ? null : id); if (wave) setLearnMix(id); }}><i aria-hidden="true" />{label}</button>
                );
              })}
            </div>
          </div>
          {waveNow && <div className="mp-hint" data-testid="music-wave-hint">«Волна» подбирает пьесы сама: начинает спокойно, переходит плавно. ♥ — пьеса будет звучать чаще</div>}
          <div className="mp-foot">
            {[['Музыка', music, (v) => { setMusic(v); Audio.setMusic(v); if (learn) { setLearnMusic(v); setMusicPaused(null); } else setWorldMusic(v); }, Music],
              ['Звуки интерфейса', sfx, (v) => { setSfx(v); Audio.setSfx(v); if (learn) setLearnSfx(v); else setWorldSfx(v); if (v) Audio.play('click'); }, Volume2]].map(([label, val, set, Icon]) => (
                <div key={label} className="mp-sw-row">
                  <Icon size={15} className={val ? 'on' : ''} />
                  <span>{label}</span>
                  <button className={`mp-sw${val ? ' on' : ''}`} role="switch" aria-checked={val} aria-label={label} data-testid={Icon === Music ? 'music-toggle' : 'sfx-toggle'}
                    onClick={() => set(!val)}><i aria-hidden="true" /><span className="mp-sw-t">{val ? 'вкл' : 'выкл'}</span></button>
                </div>
              ))}
            <div className="mp-vol">
              <VolumeX size={15} aria-hidden="true" />
              <input type="range" className="mp-range" aria-label="Громкость" min={0} max={1} step={0.05} value={vol} style={{ '--v': `${Math.round(vol * 100)}%` }}
                onChange={(e) => { const v = parseFloat(e.target.value); setVol(v); Audio.setVolume(v); setWorldVolume(v); }} />
              <Volume2 size={15} aria-hidden="true" />
            </div>
          </div>
        </div>
        </div>, portalTarget,
      )}
    </div>
  );
}

/* Обучение (словарь, курс из модулей, тесты и практика) подгружается лениво
   через React.lazy() — см. комментарий в начале src/tutorial.jsx. */
const TutorialHub = React.lazy(() => import('./tutorial.jsx').then((m) => ({ default: m.TutorialHub })));

/* ============================ СОХРАНЕНИЯ ============================ */
export const SAVE_VERSION = 3;

export function validateSnapshot(data) {
  if (!data || data.app !== 'economic-panel') throw new Error('Это не сохранение Инфляции.');
  if (!data.setup || !data.economy || !Array.isArray(data.history)) throw new Error('Сохранение повреждено: не хватает состояния экономики.');
  if (data.v > SAVE_VERSION) throw new Error('Сохранение сделано в более новой версии симулятора.');
  return data;
}

/* Автосохранение текущей одиночной партии: раньше перезагрузка вкладки (случайный
   F5, восстановление после сна ноутбука) откатывала партию к главному меню, хотя
   игрок ничего не сохранял и не выходил. Слот в localStorage хранит полный снимок
   того же вида, что и ручное сохранение, и перезаписывается на каждый квартал —
   при следующем открытии страница просто открывает партию с того же места. */
export const AUTOSAVE_KEY = 'ems-autosave-v1';
/* «Своё дело» (тайкун предпринимателя) хранится отдельно: это другая игра со своим
   состоянием. Репутация от проданных компаний — в мета-записи, она переживает партии. */
export const TYCOON_SAVE_KEY = 'ems-tycoon-v1';
export const TYCOON_META_KEY = 'ems-tycoon-meta';
export function loadTycoonSave() {
  try {
    const d = JSON.parse(localStorage.getItem(TYCOON_SAVE_KEY) || 'null');
    return d && d.mode === 'tycoon' && d.country && d.country.economy && Array.isArray(d.buildings) ? d : null;
  } catch { return null; }
}
/* Какой экран был открыт на вкладке — чтобы после перезагрузки страницы «Своё дело»
   открывалось само, как одиночная партия, а не бросало в меню (или, хуже, в старую
   партию за государство, у которой тоже есть автосохранение). */
const LAST_SCREEN_KEY = 'ems-last-screen';
function tycoonWasOpen() {
  try { return localStorage.getItem(LAST_SCREEN_KEY) === 'tycoon'; } catch { return false; }
}
export function loadTycoonMeta() {
  try { return JSON.parse(localStorage.getItem(TYCOON_META_KEY) || 'null') || {}; } catch { return {}; }
}

/* Из партии вышли «Назад» браузера (docs/mechanics.md, «Адреса и история»): партия остаётся в автосохранении и ждёт в меню
   «Мира», но сама при следующей загрузке не открывается. Новая или продолженная партия отметку снимает. */
const GAME_LEFT_KEY = 'ems-game-left';
const gameLeft = () => { try { return localStorage.getItem(GAME_LEFT_KEY) === '1'; } catch { return false; } };
const setGameLeft = (on) => { try { if (on) localStorage.setItem(GAME_LEFT_KEY, '1'); else localStorage.removeItem(GAME_LEFT_KEY); } catch { /* приватный режим */ } };

export const loadAutosave = () => {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    return validateSnapshot(JSON.parse(raw));
  } catch { return null; }
};

const clearAutosave = () => { try { localStorage.removeItem(AUTOSAVE_KEY); } catch { /* ignore */ } };

/* Player ID — единственное, что остаётся на клиенте: без него некому
   адресовать слоты на сервере (аккаунтов в игре нет). Сама партия — экономика,
   история, декэижны — целиком лежит на сервере, как и сетевые комнаты. */
export const PLAYER_ID_KEY = 'ems-player-id';

export const getPlayerId = () => {
  const fresh = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `p${Date.now()}${Math.random().toString(36).slice(2)}`;
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) { id = fresh(); localStorage.setItem(PLAYER_ID_KEY, id); }
    return id;
  } catch { return fresh(); /* приватный режим — слоты проработают только эту вкладку */ }
};

/* Достижения: коллекция привязана к устройству (localStorage), а не к
   конкретному сохранению партии — открытое достижение остаётся открытым
   даже после «Начать заново» или удаления сохранения. */
export const ACHIEVEMENTS_KEY = 'ems-achievements';

export const ROLES_PLAYED_KEY = 'ems-roles-played';

export const NETWORK_PLAYED_KEY = 'ems-network-played';

export const ACHIEVEMENTS = [
  { id: 'first_quarter', icon: Play, title: 'Первый квартал', desc: 'Завершите первый квартал у руля экономики.' },
  { id: 'daily_done', icon: Medal, title: 'Вызов принят', desc: 'Пройдите вызов дня до конца, не проиграв.' },
  { id: 'biz_triple', icon: Factory, title: 'Своё дело', desc: 'В «Своём деле» утройте стоимость компании против стартовой.' },
  { id: 'biz_survivor', icon: LifeBuoy, title: 'Выжить в кризис', desc: 'В «Своём деле» выберите при старте кризисный сценарий (валютный кризис, ипотечный пузырь или гиперинфляцию — не открытую партию) и продержите компанию 12 кварталов без банкротства.' },
  { id: 'tycoon_chain', icon: Wheat, title: 'От поля до полки', desc: 'Соберите свою хлебную цепочку: ферма, мельница, хлебозавод и магазин.' },
  { id: 'tycoon_billion', icon: Crown, title: 'Миллиардер', desc: 'Доведите стоимость своей компании до миллиарда.' },
  { id: 'survivor_20', icon: Calendar, title: 'Ветеран', desc: 'Продержитесь 20 кварталов в одной партии.' },
  { id: 'survivor_40', icon: BookOpen, title: 'Долгожитель', desc: 'Продержитесь 40 кварталов в одной партии.' },
  { id: 'inflation_target', icon: Target, title: 'В яблочко', desc: 'Играя за Центробанк, удержите инфляцию рядом с целью 8 кварталов подряд.' },
  { id: 'gdp_double', icon: TrendingUp, title: 'Удвоение', desc: 'Удвойте реальный ВВП от старта партии.' },
  { id: 'low_unemployment', icon: Users, title: 'Полная занятость', desc: 'Опустите безработицу ниже 4%.' },
  { id: 'debt_control', icon: Scale, title: 'Долговая дисциплина', desc: 'Играя за Минфин, снизьте госдолг ниже 35% ВВП.' },
  { id: 'survived_crisis', icon: ShieldCheck, title: 'Пережили бурю', desc: 'Выведите страну из кризисного режима обратно к норме.' },
  { id: 'won_election', icon: Vote, title: 'Мандат доверия', desc: 'Останьтесь у власти на выборах.' },
  { id: 'all_roles', icon: Layers, title: 'Все ветви власти', desc: 'Доведите до конца хотя бы один квартал за Центробанк, Минфин, премьер-министра, президента и трейдера.' },
  { id: 'network_played', icon: Share2, title: 'На двоих', desc: 'Доиграйте хотя бы один квартал в партии по сети.' },
  { id: 'margin_call', icon: AlertTriangle, title: 'Маржин-колл', desc: 'Переживите принудительное закрытие позиций брокером и продолжите торговать.' },
  { id: 'tutorial_done', icon: GraduationCap, title: 'Курс молодого бойца', desc: 'Пройдите первый модуль обучения.' },
  { id: 'tutorial_course_done', icon: Award, title: 'Экономист', desc: 'Пройдите базовый курс целиком, вместе с экзаменом.' },
  { id: 'course_trader', icon: BarChart3, title: 'Аналитик', desc: 'Пройдите курс частного инвестора целиком, вместе с экзаменом.' },
  { id: 'course_president', icon: Landmark, title: 'Государственный ум', desc: 'Пройдите курс президента целиком, вместе с экзаменом.' },
  { id: 'course_all', icon: Medal, title: 'Красный диплом', desc: 'Пройдите три курса с экзаменами: экономическую политику, частного инвестора и президента.' },
  { id: 'promises_kept', icon: Handshake, title: 'Слово держат', desc: 'Дойдите до выборов, сдержав все три предвыборных обещания (премьер-министр или президент).' },
  { id: 'reformer', icon: Hammer, title: 'Реформатор', desc: 'Проведите три структурные реформы за одну партию (президент).' },
  { id: 'own_hands', icon: HeartHandshake, title: 'Своими руками', desc: 'Играя за президента, верните парламент, который сами же и распустили.' },
  { id: 'iron_president', icon: Gavel, title: 'Железная рука', desc: 'Играя за президента, доведите страну до тоталитарного режима.' },
  { id: 'imf_bailout', icon: LifeBuoy, title: 'Спасательный круг', desc: 'Играя за Минфин, получите экстренное финансирование МВФ вместо дефолта.' },
  { id: 'prices_stopped', icon: Award, title: 'Цены остановлены', desc: 'Доведите стабилизационную программу до конца: верните инфляцию из гиперинфляции к цели.' },
  { id: 'hardest_way_out', icon: Crown, title: 'Выход есть', desc: 'Сохраните демократию 16 кварталов в самом трудном сценарии — «Гиперинфляции».' },
  { id: 'diplomacy_sanctions', icon: Ban, title: 'Экономическое давление', desc: 'Играя за президента, введите санкции против торгового партнёра.' },
  { id: 'trade_bloc_join', icon: Globe2, title: 'Открытые границы', desc: 'Играя за президента, договоритесь о едином рынке с соседями.' },
  { id: 'cds_trade', icon: TrendingDown, title: 'Ставка на дефолт', desc: 'Совершите сделку по свопу на дефолт (CDS) в трейдерском терминале.' },
  { id: 'public_room_played', icon: DoorOpen, title: 'Открытая дверь', desc: 'Доиграйте хотя бы один квартал в открытой (публичной) сетевой комнате.' },
];

export const loadUnlockedAchievements = () => { try { return JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY) || '{}'); } catch { return {}; } };

export const loadRolesPlayed = () => { try { return JSON.parse(localStorage.getItem(ROLES_PLAYED_KEY) || '[]'); } catch { return []; } };

export const isNetworkPlayed = () => { try { return localStorage.getItem(NETWORK_PLAYED_KEY) === '1'; } catch { return false; } };

/* Ключи прогресса курса обучения и модулей — объявлены здесь (а не в tutorial.jsx,
   куда вынесен сам курс), потому что синхронизация профиля ниже читает и пишет их
   независимо от того, открывал ли человек обучение на этом устройстве. tutorial.jsx
   импортирует их обратно из этого модуля. */
export const COURSE_PROGRESS_KEY = 'ems-course-progress';

export const loadCourseProgress = () => { try { return JSON.parse(localStorage.getItem(COURSE_PROGRESS_KEY) || '{}'); } catch { return {}; } };

export const MODULE_STATE_KEY = 'ems-module-progress';

export const loadModuleState = () => { try { return JSON.parse(localStorage.getItem(MODULE_STATE_KEY) || '{}'); } catch { return {}; } };

/* Весь прогресс устройства одним объектом: достижения, сыгранные роли, сетевая
   партия, пройденные курсы и незаконченные модули. Это то, что переезжает вместе
   с профилем при связывании устройств, — слоты сохранений и так лежат на сервере. */
/* Свёрнутые блоки. Само положение лежит в ems.fold.<id> ('1' — открыт), а в
   ems.foldAt — когда его меняли: по этой отметке профиль понимает, какое из двух
   устройств свернуло блок позже, и на обоих он остаётся таким, каким его оставили. */
const FOLD_PREFIX = 'ems.fold.';
const FOLD_AT_KEY = 'ems.foldAt';
const readFoldAt = () => { try { return JSON.parse(localStorage.getItem(FOLD_AT_KEY) || '{}') || {}; } catch { return {}; } };
export const loadFold = (id, fallback) => {
  try { const v = localStorage.getItem(FOLD_PREFIX + id); return v == null ? fallback : v === '1'; } catch { return fallback; }
};
export const saveFold = (id, open) => {
  try {
    localStorage.setItem(FOLD_PREFIX + id, open ? '1' : '0');
    localStorage.setItem(FOLD_AT_KEY, JSON.stringify({ ...readFoldAt(), [id]: Date.now() }));
  } catch { /* приватный режим — просто не запоминаем */ }
};
const loadFolds = () => {
  const at = readFoldAt();
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(FOLD_PREFIX)) continue;
      const id = k.slice(FOLD_PREFIX.length);
      out[id] = [localStorage.getItem(k) === '1' ? 1 : 0, Number(at[id]) || 0];
    }
  } catch { /* приватный режим */ }
  return out;
};
const writeFolds = (folds) => {
  if (!folds || typeof folds !== 'object') return;
  const at = readFoldAt();
  let changed = false;
  Object.entries(folds).forEach(([id, v]) => {
    if (!Array.isArray(v) || (v[1] || 0) <= (Number(at[id]) || 0)) return;
    localStorage.setItem(FOLD_PREFIX + id, v[0] ? '1' : '0');
    at[id] = v[1]; changed = true;
  });
  if (changed) localStorage.setItem(FOLD_AT_KEY, JSON.stringify(at));
};

export const readLocalProgress = () => ({
  achievements: loadUnlockedAchievements(),
  roles: loadRolesPlayed(),
  network: isNetworkPlayed(),
  courses: loadCourseProgress(),
  modules: loadModuleState(),
  folds: loadFolds(),
  textbook: loadTextbookProgress(),
});

export const writeLocalProgress = (profile, { replace = false } = {}) => {
  if (!profile) return;
  try {
    if (profile.achievements) localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(profile.achievements));
    if (profile.roles) localStorage.setItem(ROLES_PLAYED_KEY, JSON.stringify(profile.roles));
    if (profile.network) localStorage.setItem(NETWORK_PLAYED_KEY, '1');
    else localStorage.removeItem(NETWORK_PLAYED_KEY);
    if (profile.courses) localStorage.setItem(COURSE_PROGRESS_KEY, JSON.stringify(profile.courses));
    if (profile.modules) localStorage.setItem(MODULE_STATE_KEY, JSON.stringify(profile.modules));
    writeFolds(profile.folds);
    // учебник — слиянием с тем, что на устройстве: ответ, данный пока шёл запрос, не пропадёт
    // (при выходе из профиля — наоборот, заменой: устройству возвращается его собственный прогресс)
    if (profile.textbook) saveTextbookProgress(replace ? mergeTextbook(profile.textbook, null) : mergeTextbook(loadTextbookProgress(), profile.textbook));
    else if (replace) localStorage.removeItem(TEXTBOOK_PROGRESS_KEY);
  } catch { /* приватный режим */ }
};

/* Синхронизация прогресса — всегда двусторонняя и всегда объединением: отправляем
   своё, получаем общее, записываем обратно. Ошибка сети тут ничего не ломает:
   локальные данные остаются как были, а следующий заход в меню попробует снова. */
/* Итог последней синхронизации — для плашки «Нет связи с сервером» в обучении (docs/mechanics.md, «Регистрация и
   вход»): VPN, плохая сеть или сбой сервера раньше молча оставляли устройство со своим старым прогрессом. */
export const SYNC_EVENT = 'ems-sync';
let lastSync = null;
export const syncState = () => lastSync;
const tellSync = (ok) => {
  lastSync = { ok, at: Date.now() };
  try { window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: lastSync })); } catch { /* нет окна */ }
};
export async function syncProfile(playerId, { background = false } = {}) {
  try {
    const session = loadAccount()?.token;
    const profile = await syncProgress(playerId, readLocalProgress(), background, session);
    if (getPlayerId() !== playerId || loadAccount()?.token !== session) return null;
    writeLocalProgress(profile);
    tellSync(true);
    return profile;
  } catch { tellSync(false); return null; }
}



// столько же, сколько в api/solo.js: слоты хранятся на сервере, клиент только рисует
export const SOLO_SLOT_COUNT = 4;

/* Место и токен — единственное, что нужно, чтобы вернуться в свою партию после
   обновления страницы: комната и так живёт на сервере (Redis/память, TTL 3 суток),
   не хватало только клиентской памяти о том, что вы уже вошли. Слотов три — можно
   одновременно вести до трёх сетевых партий (например, за разные ведомства в разных
   комнатах) и не терять доступ ни к одной из них. */
const NETWORK_SLOTS_KEY = 'ems-network-slots';

const NETWORK_SESSION_KEY_LEGACY = 'ems-network-session';

 // старый формат до введения слотов
export const NETWORK_SLOT_COUNT = 3;

export const loadNetworkSlots = () => {
  let arr;
  try { arr = JSON.parse(localStorage.getItem(NETWORK_SLOTS_KEY) || '[]'); } catch { arr = []; }
  if (!Array.isArray(arr)) arr = [];
  const slots = arr.slice(0, NETWORK_SLOT_COUNT).map((s) => ((s && s.id && s.seat && s.token) ? s : null));
  while (slots.length < NETWORK_SLOT_COUNT) slots.push(null);
  // разовая миграция: у тех, кто заходил до появления слотов, партия лежала под
  // одним старым ключом — переносим её в первый слот, чтобы не потерять доступ
  try {
    const legacy = JSON.parse(localStorage.getItem(NETWORK_SESSION_KEY_LEGACY) || 'null');
    if (legacy && legacy.id && legacy.seat && legacy.token) {
      const dup = slots.some((s) => s && s.id === legacy.id && s.seat === legacy.seat);
      if (!dup) {
        const idx = slots.findIndex((s) => !s);
        slots[idx === -1 ? 0 : idx] = { id: legacy.id, seat: legacy.seat, token: legacy.token, savedAt: Date.now() };
      }
      localStorage.removeItem(NETWORK_SESSION_KEY_LEGACY);
      writeNetworkSlots(slots);
    }
  } catch { /* ignore */ }
  return slots;
};

export const writeNetworkSlots = (slots) => {
  try { localStorage.setItem(NETWORK_SLOTS_KEY, JSON.stringify(slots)); }
  catch { /* приватный режим/квота — не критично, просто не восстановимся после обновления */ }
};

export const clearNetworkSlotAt = (idx) => { const slots = loadNetworkSlots(); slots[idx] = null; writeNetworkSlots(slots); };

// квартал и режим партии по каждому запомненному месту — общий хук для лобби и
// главного меню (см. NetworkLobby и MainMenu): комната всегда живёт на сервере,
// так что превью не устаревает так, как устаревал локальный снимок в одиночной
// игре — здесь только не хватало самого запроса.
export function useNetworkSlotPreviews(slots) {
  const [slotPreviews, setSlotPreviews] = useState({});
  React.useEffect(() => {
    let cancelled = false;
    slots.forEach((slot, idx) => {
      if (!slot) return;
      fetchRoom(slot.id).then((d) => { if (!cancelled && d.room) setSlotPreviews((p) => ({ ...p, [idx]: d.room })); }).catch(() => {});
    });
    return () => { cancelled = true; };
  }, [slots]);
  return slotPreviews;
}

export const roomCodeFromUrl = () => {
  if (typeof window === 'undefined') return '';
  return (new URLSearchParams(window.location.search).get('room') || '').toUpperCase();
};

// краткие ярлыки кризисов для превью в браузере открытых комнат — список
// комнат нарочно лёгкий (без полной экономики), поэтому берём готовые id
// из activeCrises, а не CRISIS_INFO с его иногда функциональными label
/* Сетевая игра — лобби, вход в комнату и экран партии — вынесена в отдельный
   чанк src/network.jsx и грузится лениво: при первом заходе на сайт человек
   видит меню, и полторы тысячи строк сетевого экрана ему пока не нужны.
   Помощники слотов (сохранённые сетевые партии в меню) остаются здесь. */
const NetworkEntryScreen = React.lazy(() => import('./network.jsx').then((m) => ({ default: m.NetworkEntryScreen })));

const NetworkGameScreen = React.lazy(() => import('./network.jsx').then((m) => ({ default: m.NetworkGameScreen })));

/* Экран одиночной партии (src/game.jsx) вместе с движком экономики тоже грузится
   лениво: меню и экран новой партии не ждут его. Пока человек выбирает роль,
   чанк успевает подтянуться заранее — см. preloadGame. */
const loadGame = () => import('./game.jsx');
/* меню «Мира» и экран новой партии — ленивый модуль (src/world-menu.jsx): на приветствии и в обучении не нужны */
const loadWorldMenu = () => import('./world-menu.jsx');
const MainMenu = React.lazy(() => loadWorldMenu().then((m) => ({ default: m.MainMenu })));
const SetupScreen = React.lazy(() => loadWorldMenu().then((m) => ({ default: m.SetupScreen })));
// «Своё дело» — отдельная игра и отдельный чанк
const TycoonScreen = React.lazy(() => import('./tycoon.jsx').then((m) => ({ default: m.TycoonScreen })));
// тренажёр: лаборатория и задачи на 10 минут — отдельный чанк
const LabScreen = React.lazy(() => import('./trainer.jsx').then((m) => ({ default: m.LabScreen })));
// учебник: главы, KaTeX, приложения — свой чанк
const TextbookScreen = React.lazy(() => import('./textbook.jsx').then((m) => ({ default: m.TextbookScreen })));
// путь уроков, практика и профиль учёбы — вместе с учебником (формулы и графики те же)
/* вкладка обучения рисует Путь по указателю курса (src/learn/course-core.js). У пробного курса политологии указателя
   нет: для него сначала грузится курс целиком, потом вкладка */
const loadLearn = () => (TRACK === 'politics' ? import('./learn/course.js').then(() => import('./learn.jsx')) : import('./learn.jsx'));
const LearnTab = React.lazy(() => loadLearn().then((m) => ({ default: m.LearnTab })));
const Welcome = React.lazy(() => import('./welcome.jsx'));
// витрина дизайн-системы обучения — внутренняя страница …/#ds
const DsShowcase = React.lazy(() => import('./ds-showcase.jsx'));
const DrillsScreen = React.lazy(() => import('./trainer.jsx').then((m) => ({ default: m.DrillsScreen })));
const GameScreen = React.lazy(() => loadGame().then((m) => ({ default: m.GameScreen })));
// подгрузить экран партии заранее (при наведении на «Новая партия», на экране настройки)
export function preloadGame() { loadGame().catch(() => {}); }

// пока грузится чанк — заставка в стиле знака: монета-шарик надувается (src/logo.jsx)
function GameFallback({ text }) {
  return <BrandLoader text={text} background={COLOR.bg} color={COLOR.text} />;
}

// пока грузится сетевой чанк — та же заставка
function NetworkFallback() {
  return <GameFallback text="Подключаем сетевую партию" />;
}

/* Нижняя панель главного экрана: Путь, Учебник, Лиги, Лавка и «⋯» — до каждой одно касание, на
   телефоне — под большим пальцем. «⋯» открывает выбор из двух: Мир или Профиль; пока открыт один
   из них, отмечена «⋯» с его названием. «Задания» (задания дня, испытание месяца и практика) —
   карточка наверху Пути, а не вкладка. Урок открывается поверх неё во весь экран. Открытая
   вкладка — не кнопка перехода: путь назад у подэкранов (учебник поверх вкладки) один — их
   собственный «назад». */
const MORE_TABS = [
  { id: 'world', icon: MapIcon, label: 'Мир', text: 'Игра: партия, Лаборатория, Своё дело' },
  { id: 'news', icon: Newspaper, label: 'Новости', text: 'Что нового в Инфляции' },
  { id: 'profile', icon: UserRound, label: 'Профиль', text: 'Серия, марки, печати, настройки' },
];
function BottomNav({ tab, onTab, onReselect = null }) {
  const learning = tab !== 'world';
  const [menu, setMenu] = useState(false);
  const inMore = MORE_TABS.find((t) => t.id === tab);
  // свежий выпуск «Что нового» ещё не открывали — точка на «⋯» и плашка «новое» у «Новостей»;
  // выпуск, вышедший до первого дня ученика, — не новость: новичку новое всё
  // и новое от друзей (печать, юнит, забег) после прошлого открытия ленты — тоже точка
  // лиги и лавка открываются после первых уроков (src/learn/unlocks.js) — до того у вкладки замок;
  // прогресс пришёл с другого устройства — пересчитать замки и точку новостей
  const [progTick, setProgTick] = useState(0);
  useEffect(() => { const f = () => setProgTick((x) => x + 1); window.addEventListener(PROGRESS_EVENT, f); return () => window.removeEventListener(PROGRESS_EVENT, f); }, []);
  const newsNew = React.useMemo(() => { const l = loadTextbookProgress().learn; return (!readNewsSeen(l)[LATEST_NEWS.id] && newsForLearner(LATEST_NEWS, learnerSince(l)))
    || friendNewsSince(((friendsState() || {}).friends) || [], readFeedSeenAt()); }, // eslint-disable-next-line react-hooks/exhaustive-deps
  [tab, menu, progTick]);
  const locks = React.useMemo(() => { const l = loadTextbookProgress().learn; return { league: !featureOpen(l, 'league'), shop: !featureOpen(l, 'shop'), world: !featureOpen(l, 'world') }; }, [tab, menu, progTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = [
    { id: 'path', icon: Route, label: 'Путь' },
    { id: 'book', icon: BookOpenText, label: 'Учебник' },
    { id: 'league', icon: Trophy, label: 'Лиги', lock: locks.league },
    { id: 'shop', icon: ShoppingBag, label: 'Лавка', lock: locks.shop },
    // подпись не меняется («Ещё», а не «Мир»/«Профиль»): открытый пункт подсвечен внутри меню (docs/mechanics.md, «Навигация»)
    { id: 'more', icon: Ellipsis, label: 'Ещё', menu: true, open: menu, dot: newsNew && tab !== 'news' },
  ];
  useEffect(() => {
    if (!menu) return undefined;
    const esc = (e) => { if (e.key === 'Escape') setMenu(false); };
    const away = (e) => { if (!e.target.closest || !e.target.closest('[data-testid="bottom-nav"]')) setMenu(false); };
    document.addEventListener('keydown', esc); document.addEventListener('pointerdown', away);
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('pointerdown', away); };
  }, [menu]);
  const go = (t) => {
    Audio.prime(); Audio.play('tab');
    if (t === 'more') { setMenu((x) => !x); return; }
    setMenu(false); onTab(t);
  };
  // та же панель из дизайн-системы: в обучении — бумага (или тушь), в «Мире» — его тёмная тема
  return (
    <DsRoot theme={dsThemeId()} world={learning ? null : COLOR} style={{ background: 'none' }}>
      <Tabs tabs={tabs} active={inMore ? 'more' : tab} onTab={go}
        onReselect={(t) => { if (t === 'more') { go('more'); return; } if (onReselect) { Audio.play('tab'); onReselect(t); } }}>
        {menu && (
          <div className="ds-more" role="menu" aria-label="Ещё" data-testid="more-menu">
            {MORE_TABS.map((t) => {
              const Icon = t.icon; const on = tab === t.id;
              return (
                <button key={t.id} type="button" role="menuitem" data-tab={t.id} aria-current={on ? 'page' : undefined} data-nav-target={on ? undefined : `tab:${t.id}`}
                  onClick={() => { setMenu(false); if (on) { if (onReselect) onReselect(t.id); return; } Audio.play('tab'); onTab(t.id); }}>
                  <Icon size={22} aria-hidden="true" /><span>{t.label}{t.id === 'news' && newsNew && <span className="ds-new">новое</span>}{t.id === 'world' && locks.world && <Lock size={13} aria-label="откроется позже" data-testid="world-lock" style={{ marginLeft: 6, verticalAlign: '-1px' }} />}<small>{on ? 'сейчас открыто' : t.id === 'world' && locks.world ? 'Откроется после 10-го урока' : t.text}</small></span>
                </button>
              );
            })}
          </div>
        )}
      </Tabs>
    </DsRoot>
  );
}

/* Экран не должен пропадать целиком. Любая ошибка при отрисовке в React
   размонтирует всё дерево — и вместо игры остаётся белая страница, по которой
   нельзя понять ни что сломалось, ни как вернуться. Граница ошибок ловит такой
   сбой на уровне экрана: показывает, что именно случилось, и оставляет дорогу
   обратно в меню. Сохранения при этом целы — они на сервере. */
function CrashScreen({ error, onMenu }) {
  return (
    <div className="ems-root ems-hero-bg" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '44px 16px', minHeight: '100vh' }}>
      <GlobalStyle />
      <div className="ems-panel-raised" style={{ maxWidth: 520, width: '100%', padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
          <AlertTriangle size={16} color={COLOR.rust} />
          <span className="ems-serif" style={{ fontSize: 16, color: COLOR.rust }}>Экран не открылся</span>
        </div>
        <div style={{ fontSize: 12, color: COLOR.muted, lineHeight: 1.5, marginBottom: 12 }}>
          Произошла ошибка при отрисовке. Партии это не касается: сохранения лежат на сервере и никуда не делись —
          можно вернуться в меню и загрузить их заново.
        </div>
        <div className="ems-mono" style={{ fontSize: 12, color: COLOR.faint, background: COLOR.panelAlt,
          border: `1px solid ${COLOR.border}`, borderRadius: 3, padding: '9px 10px', marginBottom: 14,
          maxHeight: 120, overflow: 'auto', wordBreak: 'break-word' }}>
          {String((error && error.message) || error || 'неизвестная ошибка')}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="ems-btn primary" style={{ flex: 1, minWidth: 160, padding: '11px 0' }} onClick={onMenu}>
            Вернуться в меню
          </button>
          <button className="ems-btn" style={{ flex: 1, minWidth: 160, padding: '11px 0' }}
            onClick={() => window.location.reload()}>
            Перезагрузить страницу
          </button>
        </div>
      </div>
    </div>
  );
}

class ScreenErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  // на сайт выложили новую сборку, а старой части приложения уже нет — один раз перезагружаемся (src/lib/chunk-reload.js)
  static getDerivedStateFromError(error) { return { error, reloading: reloadPending() || (isChunkError(error) && reloadOnce()) }; }
  // сбой экрана — и владельцам, обезличенно (src/lib/crash.js)
  componentDidCatch(error, info) { if (this.state.reloading) return; console.error('Экран упал:', error, info); reportCrash(error, 'boundary'); }
  componentDidUpdate(prev) {
    // сменили экран — пробуем снова: ошибка была у того, который уже закрыт
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null, reloading: false });
  }
  render() {
    if (this.state.error && this.state.reloading) {
      return <div className="ems-root ems-hero-bg" role="status" data-testid="chunk-reloading" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', color: COLOR.muted, fontSize: 14 }}>Вышло обновление — открываем новую версию…</div>;
    }
    if (this.state.error) return <CrashScreen error={this.state.error} onMenu={this.props.onMenu} />;
    return this.props.children;
  }
}

export default function MacroSimulator() {
  // партия из автосохранения открывается сама, минуя меню — но только если
  // в адресе нет приглашения в сетевую комнату: оно важнее того, что было
  // открыто на этой вкладке раньше
  // до ухода со страницы было открыто «Своё дело» — открываем его, а не партию за государство
  // «Мир» закрыт (проба с приветствия кончилась, docs/mechanics.md, «„Мир“ на пробу») — сохранённая партия сама не открывается
  const [worldShut] = useState(() => trialEnded() && !featureOpen(loadTextbookProgress().learn, 'world'));
  const [resumeTycoon] = useState(() => (!roomCodeFromUrl() && !worldShut && tycoonWasOpen() ? loadTycoonSave() : null));
  const [loaded, setLoaded] = useState(() => (roomCodeFromUrl() || resumeTycoon || worldShut || gameLeft() ? null : loadAutosave()));
  const [setup, setSetup] = useState(() => (roomCodeFromUrl() || resumeTycoon || worldShut || gameLeft() ? null : (loadAutosave() || {}).setup || null));
  const [nonce, setNonce] = useState(0);
  // оформление «Мира» — сохранённое на устройстве или по ночной теме из настроек (ds-tokens.js)
  const [theme, setThemeState] = useState(worldThemeId);
  const [network, setNetwork] = useState(null);
  // 'menu' — главная страница; 'setup' — анкета новой одиночной партии;
  // 'network' — лобби подключения на двоих. Ссылка-приглашение (?room=)
  // ведёт сразу в лобби, минуя меню.
  const [view, setView] = useState(() => (roomCodeFromUrl() ? 'network' : 'menu'));
  /* Главный экран — оболочка с нижней панелью: Путь (уроки), Практика, Теория (учебник как
     справочник), Мир (партия, «Своё дело», лаборатория) и Профиль. view 'menu' — оболочка,
     tab — открытая вкладка; из Лаборатории или партии возвращаемся на ту же вкладку. */
  /* Вкладка — из адреса (src/lib/route.js; docs/mechanics.md, «Адреса и история»): /, /book, /league, /shop, /profile,
     /world, /news. Смена вкладки — новая запись истории; «Назад» и «Вперёд» браузера возвращают вкладку по адресу. */
  const [tab, setTabRaw] = useState(() => router().current().tab);
  const setTab = (t, opts) => { router().navigate({ tab: t }, opts); setTabRaw(t); window.scrollTo(0, 0); };
  React.useEffect(() => {
    // незнакомый адрес — это Путь: адрес поправляем, чтобы перезагрузка и ссылка вели туда же
    if (!router().current().known) router().navigate({ tab: 'path' }, { replace: true });
    return router().subscribe((r) => { setTabRaw((t) => { if (t !== r.tab) window.scrollTo(0, 0); return r.tab; }); });
  }, []);
  // аналитика: открыли вкладку «Мир» — не чаще раза в день с устройства (docs/mechanics.md, «Аналитика»)
  React.useEffect(() => { if (tab === 'world' && view === 'menu') trackDaily('world_open'); }, [tab, view]);
  /* Вход обязателен: без аккаунта — только приветствие, вход и регистрация (src/welcome.jsx).
     Экран входа закрывается событием ems-account-ready, когда аккаунт сохранён и код
     восстановления показан; выход из аккаунта возвращает на приветствие. */
  const account = useAccount();
  const [showcase, setShowcase] = useState(() => typeof window !== 'undefined' && window.location.hash === '#ds');
  React.useEffect(() => {
    const f = () => setShowcase(window.location.hash === '#ds');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  /* Гость (src/lib/guest.js): «Начать» → цель → сразу первый урок, без аккаунта. Регистрация —
     после урока («Сохраните прогресс»): тогда ворота открываются на экране регистрации. */
  const [guest, setGuest] = useState(() => !loadAccount() && isGuest());
  const [gate, setGate] = useState(() => !loadAccount() && !isGuest());
  const [gateScreen, setGateScreen] = useState('hello');
  const [firstLesson, setFirstLesson] = useState(false);
  // «Мир» на пробу кончился — окно «Пробная игра окончена» (src/lib/world-trial.js)
  const [trialOver, setTrialOver] = useState(false);
  React.useEffect(() => {
    const ready = () => { setTrialOver(false); setGate(false); setGuest(false); setView('menu'); setTab('path', { replace: true }); };
    const guestStart = () => { setGuest(true); setGate(false); setView('menu'); setTab('path', { replace: true }); setFirstLesson(true); };
    const guestSave = () => { setTrialOver(false); setGateScreen('register'); setGate(true); window.scrollTo(0, 0); };
    const guestLogin = () => { setTrialOver(false); setGateScreen('login'); setGate(true); window.scrollTo(0, 0); };
    // с приветствия — сразу в «Мир», без аккаунта и уроков
    const worldTrial = () => { setGuest(true); setGate(false); setView('menu'); setTab('world', { replace: true }); track('world_trial_start'); };
    window.addEventListener('ems-account-ready', ready);
    window.addEventListener(GUEST_START, guestStart);
    window.addEventListener(GUEST_SAVE, guestSave);
    window.addEventListener(GUEST_LOGIN, guestLogin);
    window.addEventListener(WORLD_TRIAL, worldTrial);
    return () => { window.removeEventListener('ems-account-ready', ready); window.removeEventListener(GUEST_START, guestStart); window.removeEventListener(GUEST_SAVE, guestSave); window.removeEventListener(GUEST_LOGIN, guestLogin); window.removeEventListener(WORLD_TRIAL, worldTrial); };
  }, []);
  React.useEffect(() => { if (!account && !guest) { setGateScreen('hello'); setGate(true); } }, [account, guest]);
  // детский режим и имя — с сервера при каждом запуске (профиль мог поменяться на другом устройстве)
  React.useEffect(() => { refreshAccount(); }, []);
  // воронка: вернулся ли человек на следующий день и через неделю (src/lib/retention.js)
  React.useEffect(() => { checkReturn(track); }, []);
  // тёмная тема обучения переключается в профиле — перерисовать оболочку
  const [learnTick, setLearnTick] = useState(0);
  // вернулись из Лаборатории, партии или «Своего дела», открытых из учебника, — снова в учебник
  const [reopenBook, setReopenBook] = useState(false);
  // учебник открыт поверх вкладки обучения: внизу подсвечен «Учебник»; closeTick закрывает его
  const [bookOver, setBookOver] = useState(false);
  // идёт урок (или особый урок во весь экран) — нижняя панель под ним недоступна с клавиатуры и для чтения с экрана
  const [navOff, setNavOff] = useState(false);
  const [closeTick, setCloseTick] = useState(0);
  // повторное нажатие на «Учебник», когда он уже открыт, — на главную страницу учебника
  const [bookHome, setBookHome] = useState(0);
  // повторное нажатие на «Путь» закрывает экран «Задания» поверх Пути
  const [pathHome, setPathHome] = useState(0);
  const [labLever, setLabLever] = useState('keyRate');
  // учебник: откуда открыта Лаборатория ({ lever, cb, mode, scenario }), куда вернуться,
  // задание для «Своего дела» и предвыбор сценария/старта в анкете
  const [labInit, setLabInit] = useState(null);
  const [fromBook, setFromBook] = useState(false);
  // партия (задача или сценарий) открыта из учебника — после неё вернуться в учебник
  const [gameFromBook, setGameFromBook] = useState(false);
  /* «Подробнее в учебнике» из партии: учебник открывается поверх, партия остаётся
     смонтированной (скрыта), «Назад в игру» возвращает туда же и на ту же прокрутку. */
  const [bookOverlay, setBookOverlay] = useState(null);
  const gameScroll = React.useRef(0);
  const openBookFromGame = React.useCallback((page) => {
    gameScroll.current = window.scrollY; setBookOverlay(page); window.scrollTo(0, 0);
  }, []);
  const closeBookOverlay = () => {
    setBookOverlay(null);
    leaveWave();
    requestAnimationFrame(() => window.scrollTo(0, gameScroll.current));
  };
  const [setupPreset, setSetupPreset] = useState(null);
  const [tycoonLesson, setTycoonLesson] = useState(null);
  // «Своё дело»: { initial } — продолжить сохранённое, { setupNew } — новое дело
  const [tycoon, setTycoon] = useState(() => (resumeTycoon ? { initial: resumeTycoon } : null));
  React.useEffect(() => {
    try { if (tycoon) localStorage.setItem(LAST_SCREEN_KEY, 'tycoon'); else localStorage.removeItem(LAST_SCREEN_KEY); } catch { /* приватный режим */ }
  }, [tycoon]);
  const showGate = gate || (!account && !guest);
  // «Мир» открывается после десятого урока (src/learn/unlocks.js): до того на вкладке — что там будет
  // и сколько уроков осталось, в оформлении обучения
  const worldLocked = tab === 'world' && !featureOpen(loadTextbookProgress().learn, 'world');
  const learning = showGate || (view === 'menu' && !setup && !network && !tycoon && (tab !== 'world' || worldLocked));
  /* «Мир» на пробу: время идёт, пока «Мир» на экране и вкладка видна; вышло — партия закрывается (она сохранена),
     вкладка «Мир» — под замком, поверх — «Пробная игра окончена» */
  const [trialLeftS, setTrialLeftS] = useState(() => trialLeft());
  const trialOn = !learning && !showGate && trialActive();
  React.useEffect(() => {
    if (!trialOn) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const ended = tickTrial(1);
      setTrialLeftS(trialLeft());
      if (ended) {
        setNetwork(null); setLoaded(null); setSetup(null); setTycoon(null); setView('menu'); setTab('world', { replace: true });
        setTrialOver(true); track('world_trial_end');
      }
    }, 1000);
    return () => clearInterval(id);
  }, [trialOn]);
  // обучение — в своей светлой (или тёмной по выбору) теме; «канцелярия» — только в «Мире»
  applyTheme(learning ? learnThemeId() : theme);
  /* Звук: в обучении музыка по умолчанию выключена (своя настройка в профиле), звуки
     ответов — отдельный переключатель, по умолчанию включён. В «Мире» — его настройки из
     панели звука; они сохраняются, так что выключенная музыка не заиграет после перезагрузки.
     Меняем только то, что отличается: setMusic(true) грузит звуковой движок, а он нужен не
     раньше первого клика. */
  React.useEffect(() => {
    const music = learning ? learnMusic() : worldMusic(); const sfx = learning ? learnSfx() : worldSfx();
    if (Audio.opts.music !== music) Audio.setMusic(music);
    if (Audio.opts.sfx !== sfx) Audio.setSfx(sfx);
    // громкость — одна, и в обучении тоже из памяти (п. 13: «странно, что не сохраняется громкость музыки»)
    if (Audio.opts.volume !== worldVolume()) Audio.setVolume(worldVolume());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learning, learnTick]);
  const setTheme = (id) => { setWorldTheme(id); applyTheme(id); setThemeState(id); };
  // ночную тему переключили в настройках — «Мир» тоже следует ей (если там не выбрано своё той же яркости)
  React.useEffect(() => { setThemeState(worldThemeId()); }, [learnTick]);
  const startLoaded = (data) => { setGameFromBook(false); setLoaded(data); setSetup(data.setup); setNonce((n) => n + 1); };
  const goMenu = () => setView('menu');
  const backToBook = () => { setReopenBook(true); setView('menu'); };
  // назад из Лаборатории, анкеты или тайкуна: в учебник, если пришли из него
  const goBack = () => { if (fromBook) { setFromBook(false); backToBook(); } else goMenu(); };
  // переключение между меню/анкетой/сетью/игрой не перезагружает страницу,
  // поэтому без явного сброса скролл оставался там, где был на предыдущем
  // экране — короткий новый экран открывался уже наполовину прокрученным
  const screenKey = network ? 'network-game' : tycoon ? 'tycoon' : setup ? 'game' : view;
  React.useEffect(() => { window.scrollTo(0, 0); }, [screenKey]);

  const backToMenu = () => { setNetwork(null); setLoaded(null); setSetup(null); goMenu(); };
  /* Экраны «Мира» поверх вкладки (партия, «Своё дело», сетевая игра, анкета, лаборатория, задачи, обучение) — слой истории:
     «Назад» браузера закрывает экран и возвращает туда, откуда его открыли (в учебник или на вкладку). Партия при этом
     не теряется: она в автосохранении и ждёт в меню «Мира». */
  const worldOver = !showGate && !!(tycoon || network || setup || view !== 'menu');
  useHistoryLayer(worldOver, () => {
    if (setup && !tycoon && !network) setGameLeft(true);
    const toBook = fromBook || gameFromBook;
    setBookOverlay(null); setTycoon(null); setNetwork(null); setLoaded(null); setSetup(null); setSetupPreset(null); setTycoonLesson(null); setLabInit(null);
    setFromBook(false); setGameFromBook(false);
    if (toBook) backToBook(); else goMenu();
  });
  // партия на экране — отметка «вышли „Назад“» снята
  React.useEffect(() => { if (setup) setGameLeft(false); }, [setup]);
  // «Подробнее в учебнике» из партии — слой поверх партии
  useHistoryLayer(!!bookOverlay && !showGate, () => closeBookOverlay());
  const startTycoon = (x) => {
    if (loadTycoonSave() && !window.confirm('Начать новое дело? Сохранённая компания будет потеряна (репутация останется).')) return;
    setTycoon({ lesson: tycoonLesson, setupNew: { start: x.sector || 'farm', scenario: x.scenario, difficulty: x.difficulty, cbPersona: x.cbPersona,
      mofPersona: x.mofPersona, presPersona: x.president && x.president.persona, president: !!(x.president && x.president.enabled) } });
    setTycoonLesson(null);
  };
  const screen = (() => {
    if (tycoon) {
      return (
        <Suspense fallback={<GameFallback />}>
          <TycoonScreen key={tycoon.initial ? 'load' : JSON.stringify(tycoon.setupNew)} initial={tycoon.initial} setupNew={tycoon.setupNew}
            lesson={tycoon.lesson || null} onExit={() => { setTycoon(null); goBack(); }} />
        </Suspense>
      );
    }
    if (network) {
      return (
        <Suspense fallback={<NetworkFallback />}>
          <NetworkGameScreen network={network} theme={theme} setTheme={setTheme} onExit={() => { setNetwork(null); goMenu(); }} />
        </Suspense>
      );
    }
    if (!setup) {
      if (view === 'setup' || view === 'setup-biz') {
        return (
          <Suspense fallback={<GameFallback />}>
            <SetupScreen key={`${theme}${view}`} initialRole={view === 'setup-biz' ? 'entrepreneur' : null}
              initialScenario={setupPreset && setupPreset.scenario} initialSector={setupPreset && setupPreset.sector}
              onStart={(x) => { setSetupPreset(null); if (x.role === 'entrepreneur') { startTycoon(x); return; } setGameFromBook(fromBook); setFromBook(false); clearAutosave(); setLoaded(null); setSetup(x); }}
              onBack={() => { setSetupPreset(null); setTycoonLesson(null); goBack(); }}
            />
          </Suspense>
        );
      }
      if (view === 'network') {
        return (
          <Suspense fallback={<NetworkFallback />}>
            <NetworkEntryScreen key={theme} onEnter={(net) => setNetwork(net)} onBack={goMenu} />
          </Suspense>
        );
      }
      if (view === 'lab') {
        return (
          <Suspense fallback={<GameFallback />}>
            <LabScreen key={`${theme}:${labLever}:${JSON.stringify(labInit)}`} initialLever={labLever} initial={labInit} onBack={() => { setLabInit(null); goBack(); }} />
          </Suspense>
        );
      }
      if (view === 'drills') {
        return (
          <Suspense fallback={<GameFallback />}>
            <DrillsScreen key={theme} onBack={goMenu} onStart={(x) => { setGameFromBook(false); clearAutosave(); setLoaded(null); setSetup(x); }} />
          </Suspense>
        );
      }
      if (view === 'tutorial') {
        return (
          <Suspense fallback={<GameFallback text="Открываем обучение" />}>
            <TutorialHub key={theme}
              onBack={goMenu}
              onStartRealGame={() => setView('setup')}
            />
          </Suspense>
        );
      }
      const startDrill = (x) => { setFromBook(false); setGameFromBook(true); clearAutosave(); setLoaded(null); setSetup(x); };
      return (
        <div data-testid="shell" data-tab={tab} data-winter={winterSeason() || undefined}>
          <main id="main" tabIndex={-1}>
          {tab === 'world' && worldLocked ? (
            <DsRoot theme={dsThemeId()} style={{ minHeight: '100vh' }}>
              <div style={{ maxWidth: 560, margin: '0 auto', padding: '24px 16px 120px' }} data-testid="world-locked">
                {trialEnded() && <WorldTrialSaved hasAccount={!!account} />}
                <FeatureLocked id="world" learn={loadTextbookProgress().learn} onPath={() => setTab('path')} />
              </div>
            </DsRoot>
          ) : tab === 'world' ? (
            <Suspense fallback={<GameFallback />}>
            <MainMenu key={theme} theme={theme} setTheme={setTheme} inShell
              onNewGame={() => { setFromBook(false); setGameFromBook(false); setSetupPreset(null); setView('setup'); }}
              onNetwork={() => setView('network')}
              onTutorial={() => setView('tutorial')}
              onLab={() => { setFromBook(false); setLabInit(null); setLabLever('keyRate'); setView('lab'); }}
              onDrills={() => setView('drills')}
              onLoad={startLoaded}
              onEnterNetwork={setNetwork}
              onDaily={(daily) => { clearAutosave(); setLoaded(null); setSetup(daily); }}
              onTycoon={(save) => { setFromBook(false); setSetupPreset(null); setTycoonLesson(null); if (save) setTycoon({ initial: save }); else setView('setup-biz'); }}
            />
            </Suspense>
          ) : (
            <div className="ems-root">
              <GlobalStyle />
              <Suspense fallback={<GameFallback />}>
                <LearnTab tab={tab} onTab={setTab} reopenBook={reopenBook} onBookReopened={() => setReopenBook(false)} onThemeChange={() => setLearnTick((k) => k + 1)}
                  onBookOver={setBookOver} onBusy={setNavOff} closeTick={closeTick} bookHome={bookHome} pathHome={pathHome} guest={guest} firstLesson={firstLesson} onFirstLesson={() => setFirstLesson(false)}
                  bookHandlers={{
                    onOpenLab: (init) => { setFromBook(true); setLabInit(init); setLabLever(init.lever); setView('lab'); },
                    onStartDrill: startDrill,
                    onOpenTycoon: (taskId, task) => {
                      if (!task) return;
                      setFromBook(true);
                      const save = loadTycoonSave();
                      const lesson = { id: taskId, ...task };
                      if (save) { setTycoon({ initial: save, lesson }); return; }
                      setTycoonLesson(lesson); setSetupPreset({ sector: task.start }); setView('setup-biz');
                    },
                    onOpenScenario: (id) => { setFromBook(true); setSetupPreset({ scenario: id }); setView('setup'); },
                  }} />
              </Suspense>
            </div>
          )}
          </main>
          {/* учебник поверх вкладки (например, «Открыть теорию» из карточки урока) — внизу отмечен «Учебник»;
              нажатие на вкладку закрывает его */}
          <div inert={navOff && tab !== 'world'} data-testid="bottom-nav-wrap">
          <BottomNav tab={bookOver && tab !== 'world' ? 'book' : tab} onTab={(t) => { if (bookOver) { setBookOver(false); setCloseTick((k) => k + 1); } setTab(t); }}
            onReselect={(t) => {
              /* повторное касание вкладки — как «назад» к её началу: учебник — в оглавление,
                 Путь — к рекомендованному уроку, лавка и профиль — наверх */
              if (t === 'book') setBookHome((k) => k + 1);
              // учебник поверх другой вкладки («Мой прогресс» из профиля): внизу горит «Учебник», и касание
              // по нему — тоже «на главную учебника», а не пустое нажатие
              if (t === 'book' && bookOver) { setBookOver(false); setCloseTick((k) => k + 1); setTab('book'); }
              if (t === 'path') setPathHome((k) => k + 1);
              if ((t === 'shop' || t === 'profile' || t === 'league' || t === 'news') && typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              // профиль: повторное касание закрывает и страницы поверх него — настройки, уведомления
              if (t === 'profile') setCloseTick((k) => k + 1);
            }} />
          </div>
        </div>
      );
    }
    return (
      <Suspense fallback={<GameFallback />}>
        <GameScreen key={`${JSON.stringify(setup)}:${nonce}`} setup={setup} initial={loaded}
          theme={theme} setTheme={setTheme}
          onRestart={() => {
            const wasDrill = !!setup.drill; clearAutosave(); setLoaded(null); setSetup(null);
            if (gameFromBook) { setGameFromBook(false); backToBook(); } else setView(wasDrill ? 'drills' : 'menu');
          }} onLoadState={startLoaded}
          onReplay={setup.drill ? () => { clearAutosave(); setLoaded(null); setNonce((n) => n + 1); } : null} />
      </Suspense>
    );
  })();
  const inGame = !tycoon && (network || setup);
  const wrapped = inGame ? (
    <BookLinkContext.Provider value={openBookFromGame}>
      <div style={bookOverlay ? { display: 'none' } : undefined}>{screen}</div>
      {bookOverlay && (
        <Suspense fallback={<GameFallback />}>
          <TextbookScreen key={`${theme}:${JSON.stringify(bookOverlay)}`} startPage={bookOverlay} backLabel="← Назад в игру" floatBack onBack={closeBookOverlay} />
        </Suspense>
      )}
    </BookLinkContext.Provider>
  ) : screen;
  if (showcase) return <Suspense fallback={<GameFallback />}><DsShowcase /></Suspense>;
  if (showGate) {
    return (
      <main id="main" tabIndex={-1} className="ems-root" data-testid="gate" data-winter={winterSeason() || undefined}>
        <GlobalStyle />
        <Suspense fallback={<GameFallback />}><Welcome key={gateScreen} initialScreen={gateScreen} onCancel={guest ? () => setGate(false) : null} /></Suspense>
      </main>
    );
  }
  /* область main — на каждом экране одна (docs/mechanics.md, «Доступность»): в оболочке с нижней панелью она вокруг
     содержимого вкладки (панель — рядом, своей областью nav), у остальных экранов — вокруг всего экрана */
  const inShell = !tycoon && !network && !setup && view === 'menu';
  const body = inShell ? wrapped : <main id="main" tabIndex={-1} data-winter={winterSeason() || undefined}>{wrapped}</main>;
  // ник под запретом: окно «Смените ник» или экран блокировки (src/account.jsx) — поверх любого экрана
  return (
    <ScreenErrorBoundary resetKey={screenKey} onMenu={backToMenu}>{body}<NameGate />
      {trialOn && <WorldTrialChip left={trialLeftS} />}
      {trialOver && <DsRoot theme={dsThemeId()}><WorldTrialEnd hasAccount={!!account} onLessons={() => { setTrialOver(false); setTab('path'); }} /></DsRoot>}
    </ScreenErrorBoundary>
  );
}
