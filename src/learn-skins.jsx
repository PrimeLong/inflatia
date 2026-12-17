/* ТЕМЫ УРОКА (docs/mechanics.md, «Темы урока»): покупаются в лавке («Для урока») и меняют урок целиком —
   живой фон за заданием, свои кнопки вариантов и главной кнопки и свой отклик на ответ (событие
   ems-answer из урока, src/learn-decor.jsx):
   • «Биржа» — тёмный терминал: сетка, графики котировок плывут, лента тикеров; варианты — строки
     терминала «> …»; верный ответ — зелёная свеча «▲», ошибка — красная «▼»;
   • «Монетный двор» — гильош-розетка медленно вращается, золотая пыль поднимается; варианты —
     банкноты с гильошированной рамкой; верный ответ — падает и звенит монета;
   • «Чертёж» — синька: сетка, циркуль и кривые чертятся сами; варианты — чертёжные надписи с
     засечками; верный ответ — карандашная галочка;
   • «Северное сияние» — ночное небо, звёзды и переливы сияния; варианты — матовое стекло; верный
     ответ — падающая звезда.
   У темы своя палитра (тёмная или светлая) независимо от темы приложения — подписи остаются
   контрастными; верный и неверный ответ подсвечены в любой теме. «Уменьшить движение» —
   фон неподвижен, без отклика. Фон — слой под содержимым урока, касаний не ловит. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from './ds-art.jsx';
import { ANSWER_EVENT } from './learn-decor.jsx';
import { THEMES } from './MacroSimulator.jsx';

export const SKINS = {
  'theme-exchange': { id: 'theme-exchange', key: 'exchange', title: 'Биржа', dark: true },
  'theme-mint': { id: 'theme-mint', key: 'mint', title: 'Монетный двор', dark: false },
  'theme-blueprint': { id: 'theme-blueprint', key: 'blueprint', title: 'Чертёж', dark: true },
  'theme-market': { id: 'theme-market', key: 'market', title: 'Вечер на ярмарке', dark: true },
  'theme-frost': { id: 'theme-frost', key: 'frost', title: 'Иней', dark: false },
  'theme-aurora': { id: 'theme-aurora', key: 'aurora', title: 'Северное сияние', dark: true },
};

// звуки ответа темы — src/learn/skin-sounds.js
export { SKIN_SOUNDS, answerSound } from './learn/skin-sounds.js';
import { loopWalk } from './learn/skin-sounds.js';

/* своя палитра темы: урок с тёмной темой — тёмный при светлом приложении, «Монетный двор» — светлый
   при тёмном. Учебные тексты внутри урока берут цвета приложения (--c-text и др.) — их тема
   переопределяет на корне урока, вместе с палитрой дизайн-системы (theme у DsRoot). */
const kebab = (k) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
export const skinTheme = (s) => (s.dark ? 'ink' : 'paper');
export function skinVars(s) {
  const c = (s.dark ? THEMES.learnDark : THEMES.learn).colors;
  return Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === 'string').map(([k, v]) => [`--c-${kebab(k)}`, v]));
}

// линия котировок «Биржи» — замкнутая по кругу (src/learn/skin-sounds.js, loopWalk)
const walkPts = (n, seed, amp) => loopWalk(n, seed, amp).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(1)}`).join(' ');
// микротекст по краю банкноты «Монетного двора»
const MICRO = 'МОНЕТНЫЙ ДВОР ИНФЛЯЦИИ · ';
const TICKER = 'НФТ ▲ 2,31% · ЗРН ▼ 0,84% · КФЕ ▲ 1,12% · СТЛ ▲ 0,40% · КРН/МОН 1,04 · ИНФЛ 4,1% · СТАВКА 2,0% · ЗЛТ ▲ 0,95% · ХЛБ ▼ 0,22% · ';

export const SKIN_CSS = `
  /* ПОВЕРХНОСТИ В ТЕМЕ (жалобы учеников 16.11, вечер: «плашка итогов не соответствует теме урока», «дизайн разбора графика не
     соответствует теме»). Тема перекрашивала варианты и кнопки, а карточки — итоги урока, график и текст шага разбора, лист
     «Чтения», задание и таблица «Нарисуй сам» — оставались нейтральными. Теперь у каждой темы своя поверхность: фон, рамка,
     скругление, шрифт и акцент; и подложка подписей графика — цвета фона темы (--chart-halo). */
  .sk-on { --sk-surface: var(--ds-card); --sk-edge: var(--ds-rule2); --sk-radius: 18px; --sk-accent: var(--ds-ok); --chart-halo: var(--ds-paper); }
  .sk-on[data-skin="exchange"] { --sk-surface: rgba(8,26,18,.92); --sk-edge: #1E5A3E; --sk-radius: 8px; --sk-accent: #19C37D; --chart-halo: #0A1B13; }
  .sk-on[data-skin="aurora"] { --sk-surface: rgba(16,22,52,.74); --sk-edge: rgba(140,200,255,.22); --sk-radius: 22px; --sk-accent: #2BE3A0; --chart-halo: #10163A; }
  .sk-on[data-skin="blueprint"] { --sk-surface: rgba(14,58,102,.9); --sk-edge: rgba(255,255,255,.5); --sk-radius: 4px; --sk-accent: #FFD166; --chart-halo: #0E3A66; }
  .sk-on[data-skin="mint"] { --sk-surface: #FFFBF0; --sk-edge: #D9C48F; --sk-radius: 14px; --sk-accent: #9A7413; --chart-halo: #FFFBF0; }
  .sk-on :is(.ds-card, .gl-stage, .gl-text, .rd-sheet, .dl-task, .dl-table, .pp-frame) { background: var(--sk-surface); border-color: var(--sk-edge); }
  /* радиус темы — у карточек; рамка портрета остаётся аркой (жалоба 19.11, «Персоналии» в «Чертеже»: «портрет стал квадратным») */
  .sk-on :is(.ds-card, .gl-stage, .gl-text, .rd-sheet, .dl-task, .dl-table) { border-radius: var(--sk-radius); }
  /* и задания (жалобы учеников 17.11: «карточки „Слов“ не под тему урока», «странный дизайн пар не по теме», «сортировка не по
     стилю урока», «инструкция мини-игры не в стиле»): карточка слова, «Как играть», строки пар, карточки сортировки и фишки —
     поверхность и рамка темы; цвет юнита (розовый у «Сберкассы») в теме заменяет её акцент */
  .sk-on:not(.sk-preview) :is(.lp-word, .lp-howto, .ln-m2-row, .lp-game-stage, .lp-trial) { background: var(--sk-surface); border-color: var(--sk-edge); border-radius: var(--sk-radius); }
  /* банк слов «Соедините» — без своей плашки-прямоугольника: слова лежат прямо на фоне темы, а при прокрутке под ним —
     лёгкое размытие (жалоба 21.11, hh-e2-match: «очень странный прямоугольник на фоне слов») */
  .sk-on:not(.sk-preview) .ln-m2-bank { background: transparent; -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
  .sk-on :is(.lp-word, .lp-word-dots, .lp-howto, .ln-m2-rows, .ln-m2-bank, .ln-sort-item, .lp-game, .lp-trial) { --u: var(--sk-accent); --u-ink: var(--sk-accent); }
  .sk-on:not(.sk-preview) .lp-word { border-top: 4px solid var(--sk-accent); box-shadow: 0 14px 30px -18px rgba(0,0,0,.6); }
  /* колыбель Ньютона на подставке и «Черновик» — тоже в теме (жалоба 18.11, graph-labor: «как-то не по теме выглядят кнопки и
     менюшка шаров Ньютона»): подставка — поверхность темы, ручка и основание — её линии и акцент, рама — цвет акцента */
  .sk-on[data-skin] { --sk-frame: var(--sk-accent); }
  /* «Слушай» и «История» — в теме урока (жалоба 18.11, lm-radio: «чёт не по стилю урока выглядит»): шапка эфира, приёмник,
     реплики и архив — поверхность и линии темы, кнопка «слушать», эквалайзер и «в эфире» — её акцент */
  .sk-on[data-skin="exchange"] { --sk-on-accent: #04120B; } .sk-on[data-skin="aurora"] { --sk-on-accent: #0B1035; }
  .sk-on[data-skin="blueprint"] { --sk-on-accent: #0E3A66; } .sk-on[data-skin="mint"] { --sk-on-accent: #FFFBF0; }
  .sk-on[data-skin] .fd { --u: var(--sk-accent); --u-ink: var(--sk-accent); }
  .sk-on[data-skin]:not(.sk-preview) .fd :is(.fd-mast, .fd-set, .fd-bubble, .fd-archive) { background: var(--sk-surface); border-color: var(--sk-edge); border-radius: var(--sk-radius);
    box-shadow: 0 14px 30px -18px rgba(0,0,0,.6); }
  .sk-on[data-skin]:not(.sk-preview) .fd .fd-set { border-top: 3px solid var(--sk-accent); }
  .sk-on[data-skin] .fd :is(.fd-mast-name, .fd-set-top) { font-family: var(--sk-font, var(--ds-sans)); }
  .sk-on[data-skin] .fd .fd-mast-name { color: var(--sk-accent); }
  .sk-on[data-skin] .fd .fd-mast svg { color: var(--sk-accent); opacity: .55; }
  .sk-on[data-skin] .fd .fd-play { background: var(--sk-accent); color: var(--sk-on-accent, #fff); box-shadow: 0 10px 24px -12px var(--sk-accent), inset 0 0 0 3px color-mix(in srgb, var(--sk-on-accent, #fff) 18%, transparent); }
  .sk-on[data-skin] .fd .fd-onair { color: var(--sk-accent); }
  .sk-on[data-skin] .fd .fd-onair::before { box-shadow: 0 0 0 3px color-mix(in srgb, var(--sk-accent) 25%, transparent); }
  .sk-on[data-skin] .ln-cradle-stand { background: var(--sk-surface); border-color: var(--sk-edge); border-radius: var(--sk-radius); box-shadow: 0 16px 34px -18px rgba(0,0,0,.7); }
  .sk-on[data-skin] .ln-cradle-grip i { background: var(--sk-edge); }
  .sk-on[data-skin] .ln-cradle-base { background: linear-gradient(90deg, color-mix(in srgb, var(--sk-accent) 70%, transparent), var(--sk-accent), color-mix(in srgb, var(--sk-accent) 70%, transparent)); }
  .sk-on[data-skin] .sk-glass { background: var(--sk-surface); border-color: var(--sk-edge); }
  .sk-on[data-skin] .sk-dock.on .sk-switch { background: var(--sk-accent); box-shadow: 0 4px 12px -4px var(--sk-accent); }
  .sk-on :is(.ln-sort-item .ds-chip, .ln-m2-slot) { background: color-mix(in srgb, var(--sk-surface) 70%, transparent); border-color: var(--sk-edge); color: inherit; border-radius: calc(var(--sk-radius) * .7); }
  .sk-on .ln-sort-item .ds-chip[aria-pressed="true"] { background: var(--sk-accent); border-color: var(--sk-accent); color: var(--sk-on-accent, #04140C); }
  .sk-on .ds-btn--secondary:not(:disabled) { background: var(--sk-surface); border-color: var(--sk-edge); color: inherit; border-radius: var(--sk-radius); }
  .sk-on[data-skin="mint"] { --sk-on-accent: #FFFBF0; }
  .sk-on[data-skin="exchange"] :is(.lp-word-term, .lp-howto, .lp-trial-card, .ln-sort-item, .ln-m2-row) { font-family: var(--ds-mono); }
  .sk-on[data-skin="blueprint"] :is(.lp-word, .lp-howto, .ln-m2-row, .ln-sort-item) { border-style: dashed !important; }
  .sk-on[data-skin="aurora"] :is(.lp-word, .lp-howto, .ln-m2-row, .ln-sort-item) { -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
  .sk-on[data-skin="aurora"] :is(.ds-card, .gl-stage, .gl-text, .rd-sheet, .dl-task) { -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); box-shadow: 0 18px 40px -24px rgba(0,0,0,.7); }
  .sk-on[data-skin="blueprint"] :is(.ds-card, .gl-stage, .gl-text, .rd-sheet, .dl-task) { border-style: dashed; border-width: 1.5px; }
  .sk-on[data-skin="exchange"] :is(.ds-card, .gl-stage, .gl-text, .rd-sheet, .dl-task) { box-shadow: 0 0 0 1px rgba(25,195,125,.08), 0 0 30px rgba(25,195,125,.06); }
  .sk-on[data-skin="exchange"] :is(.ds-card .ds-h1, .ds-card .ds-h2, .gl-text, .ds-eyebrow, .sp-label > span) { font-family: var(--ds-mono); }
  .sk-on :is(.ds-eyebrow, .sp-label > span, .gl-step) { color: var(--sk-accent); }
  .sk-on .gl-text b { background: none; }
  /* итоги урока: реплика и счётчики — акцентом темы, не розовым и не золотым по умолчанию */
  .sk-on [data-testid="lesson-result"] [data-testid="result-say"] { color: var(--sk-accent) !important; }
  .sk-on [data-testid="lesson-result"] .ln-tickets > div { background: transparent; border-color: var(--sk-edge); border-radius: calc(var(--sk-radius) * .7); }
  .sk-on [data-testid="lesson-result"] .ds-card > svg:first-of-type { filter: hue-rotate(var(--sk-hue, 0deg)); opacity: .8; }
  .sk-on[data-skin="exchange"] { --sk-hue: 200deg; } .sk-on[data-skin="aurora"] { --sk-hue: 120deg; }
  .ln-skin { position: absolute; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
  .ln-skin-fx { position: absolute; inset: 0; z-index: 5; pointer-events: none; overflow: hidden; }

  /* ---------- Биржа ---------- */
  .sk-on[data-skin="exchange"] { background: #06120D; }
  .sk-ex { background: radial-gradient(120% 80% at 50% 0%, #0D2A1E 0%, #06120D 60%);
    background-image: linear-gradient(rgba(25,195,125,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(25,195,125,.07) 1px, transparent 1px), radial-gradient(120% 80% at 50% 0%, #0D2A1E 0%, #06120D 60%);
    background-size: 100% 44px, 44px 100%, auto; }
  .sk-ex-chart { position: absolute; left: 0; width: 200%; height: 46%; animation: sk-pan 46s linear infinite; }
  .sk-ex-chart.b { top: 44%; opacity: .5; animation-duration: 70s; }
  .sk-ex-chart.a { top: 20%; opacity: .35; }
  @keyframes sk-pan { to { transform: translateX(-50%) } }
  /* лента — над нижней панелью урока, какой бы высоты она ни была (высоту меряет Backdrop); высокая панель ответа — ленты нет */
  .sk-ex-tape { position: absolute; left: 0; bottom: calc(var(--sk-foot, 92px) + 6px); white-space: nowrap; font: 700 12px var(--ds-mono); color: rgba(25,195,125,.55); letter-spacing: .06em; animation: sk-pan 38s linear infinite; transition: opacity .2s; }
  .sk-ex[data-tall="true"] .sk-ex-tape { opacity: 0; }
  .sk-on[data-skin="exchange"] .ds-opt { background: rgba(8,26,18,.9); border: 1px solid #1E5A3E; border-radius: 6px; color: #D7F5E6; font-family: var(--ds-mono); font-size: 15px; --edge: #0B2418; }
  .sk-on[data-skin="exchange"] .ds-opt::before { content: '> '; color: #19C37D; font-weight: 700; }
  .sk-on[data-skin="exchange"] .ds-opt:hover:not(:disabled) { background: rgba(14,44,30,.95); border-color: #19C37D; }
  .sk-on[data-skin="exchange"] .ds-opt[aria-pressed="true"], .sk-on[data-skin="exchange"] .ds-opt[aria-checked="true"], .sk-on[data-skin="exchange"] .ds-opt.is-sel { border-color: #19C37D; background: rgba(25,195,125,.14); box-shadow: 0 0 0 1px #19C37D, 0 0 22px rgba(25,195,125,.3); }
  .sk-on[data-skin="exchange"] .ds-btn:not(.ds-btn--ghost):not(.ds-btn--secondary):not(:disabled) { --b: #19C37D; color: #04140C; border-radius: 6px; font-family: var(--ds-mono); }
  .sk-on[data-skin="exchange"] .ln-foot { background: rgba(6,18,13,.94); border-top-color: #1E5A3E; }
  .sk-candle { position: absolute; width: 14px; border-radius: 2px; animation: sk-candle 1.6s cubic-bezier(.2, .9, .3, 1) forwards; }
  .sk-candle::before { content: ''; position: absolute; left: 6px; top: -14px; bottom: -14px; width: 2px; background: inherit; opacity: .7; }
  .sk-candle b { position: absolute; left: 50%; top: -38px; transform: translateX(-50%); font: 700 15px var(--ds-mono); white-space: nowrap; }
  .sk-candle.up { background: #19C37D; height: 90px; } .sk-candle.up b { color: #19C37D; }
  .sk-candle.down { background: #F0505A; height: 70px; } .sk-candle.down b { color: #F0505A; top: auto; bottom: -40px; }
  @keyframes sk-candle { 0% { transform: scaleY(0); opacity: 0 } 25% { transform: scaleY(1); opacity: 1 } 80% { opacity: 1 } 100% { opacity: 0; transform: translateY(-30px) } }

  /* ---------- Монетный двор ---------- */
  .sk-on[data-skin="mint"] { background: #FBF5E6; }
  .sk-mint { background: radial-gradient(90% 70% at 80% 20%, #FFF4D6 0%, #FBF5E6 55%, #F2E6C8 100%); }
  .sk-mint-rose { position: absolute; right: -18vmin; top: 6vmin; width: 78vmin; height: 78vmin; opacity: .26; animation: sk-spin 140s linear infinite; }
  .sk-mint-rose.b { right: auto; left: -30vmin; top: auto; bottom: -26vmin; width: 60vmin; height: 60vmin; opacity: .1; animation-direction: reverse; animation-duration: 180s; opacity: .18; }
  @keyframes sk-spin { to { transform: rotate(360deg) } }
  .sk-dust { position: absolute; bottom: -10px; width: 4px; height: 4px; border-radius: 50%; background: radial-gradient(circle, #FFE9A3, #C99417); box-shadow: 0 0 6px #F7DC8A;
    animation: sk-rise var(--t, 14s) linear var(--d, 0s) infinite; opacity: 0; }
  @keyframes sk-rise { 0% { opacity: 0; transform: translate(0, 0) } 10% { opacity: .9 } 90% { opacity: .7 } 100% { opacity: 0; transform: translate(var(--x, 20px), -105vh) } }
  .sk-on[data-skin="mint"] .ds-opt { border-radius: 4px; border: 2px solid #C9A548; color: #2A2112; --edge: #B38A2E;
    background: repeating-linear-gradient(45deg, rgba(201,165,72,.07) 0 2px, transparent 2px 7px), linear-gradient(#FFFDF5, #FAF0D4);
    box-shadow: inset 0 0 0 4px #FFFDF5, inset 0 0 0 5px rgba(154,116,19,.38), 0 3px 0 var(--edge); padding-left: 36px; position: relative; }
  .sk-on[data-skin="mint"] .ds-opt::before { content: '❖'; position: absolute; left: 13px; top: 50%; transform: translateY(-50%); color: #B38A2E; font-size: 13px; }
  .sk-on[data-skin="mint"] .ds-opt[aria-pressed="true"], .sk-on[data-skin="mint"] .ds-opt[aria-checked="true"], .sk-on[data-skin="mint"] .ds-opt.is-sel { background: linear-gradient(#FCEFC4, #F3DE9A); border-color: #9A7413; }
  .sk-on[data-skin="mint"] .ds-btn:not(.ds-btn--ghost):not(.ds-btn--secondary):not(:disabled) { --b: #9A7413; background-image: linear-gradient(180deg, rgba(255,255,255,.22), transparent 55%); }
  .sk-on[data-skin="mint"] .ln-foot { background: rgba(251,245,230,.95); }
  .sk-coin { position: absolute; top: -70px; width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font: 700 22px var(--ds-news, Georgia, serif); color: #7A5A0A;
    background: radial-gradient(circle at 35% 35%, #FFF1B8, #E0AE2E 55%, #9A7413); box-shadow: inset 0 0 0 4px rgba(255,255,255,.35), 0 10px 18px -6px rgba(90,60,0,.5);
    animation: sk-coin 1.7s cubic-bezier(.3, .7, .4, 1) forwards; }
  @keyframes sk-coin { 0% { transform: translateY(0) rotateY(0) } 55% { transform: translateY(46vh) rotateY(900deg) } 70% { transform: translateY(42vh) rotateY(1000deg) } 85% { transform: translateY(46vh) rotateY(1080deg); opacity: 1 } 100% { transform: translateY(46vh) rotateY(1080deg); opacity: 0 } }
  .sk-coin.miss { animation-name: sk-roll; }
  @keyframes sk-roll { 0% { transform: translate(0, 46vh) rotate(0); opacity: 0 } 15% { opacity: 1 } 100% { transform: translate(60vw, 46vh) rotate(540deg); opacity: 0 } }

  /* ---------- Чертёж ---------- */
  .sk-on[data-skin="blueprint"] { background: #11406E; }
  .sk-bp { background-color: #11406E;
    background-image: linear-gradient(rgba(255,255,255,.14) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.14) 1px, transparent 1px),
      linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px);
    background-size: 100px 100px, 100px 100px, 20px 20px, 20px 20px; }
  .sk-bp svg { position: absolute; right: -4vmin; bottom: 8vh; width: min(70vmin, 520px); height: auto; opacity: .55; }
  .sk-bp .draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: sk-draw 12s ease-in-out infinite; }
  .sk-bp .draw.b { animation-delay: 1.5s; } .sk-bp .draw.c { animation-delay: 3s; } .sk-bp .draw.d { animation-delay: 4.5s; }
  @keyframes sk-draw { 0% { stroke-dashoffset: 1 } 35%, 80% { stroke-dashoffset: 0 } 100% { stroke-dashoffset: -1 } }
  .sk-on[data-skin="blueprint"] .ds-opt { background: rgba(17,64,110,.86); border: 1.5px solid rgba(234,244,255,.75); border-radius: 2px; color: #EAF4FF; --edge: rgba(0,0,0,.25);
    font-family: var(--ds-mono); font-size: 15px; letter-spacing: .02em;
    background-image: linear-gradient(#EAF4FF, #EAF4FF), linear-gradient(#EAF4FF, #EAF4FF), linear-gradient(#EAF4FF, #EAF4FF), linear-gradient(#EAF4FF, #EAF4FF);
    background-size: 10px 2px, 2px 10px, 10px 2px, 2px 10px; background-position: -2px -2px, -2px -2px, calc(100% + 2px) calc(100% + 2px), calc(100% + 2px) calc(100% + 2px); background-repeat: no-repeat; }
  .sk-on[data-skin="blueprint"] .ds-opt:hover:not(:disabled) { background-color: rgba(30,90,150,.9); }
  .sk-on[data-skin="blueprint"] .ds-opt[aria-pressed="true"], .sk-on[data-skin="blueprint"] .ds-opt[aria-checked="true"], .sk-on[data-skin="blueprint"] .ds-opt.is-sel { border-color: #FFD166; background-color: rgba(255,209,102,.16); color: #FFF; }
  .sk-on[data-skin="blueprint"] .ds-btn:not(.ds-btn--ghost):not(.ds-btn--secondary):not(:disabled) { --b: #EAF4FF; color: #11406E; border-radius: 2px; font-family: var(--ds-mono); }
  .sk-on[data-skin="blueprint"] .ln-foot { background: rgba(13,52,92,.95); border-top-color: rgba(234,244,255,.3); }
  .sk-tick { position: absolute; width: 120px; height: 90px; animation: sk-fade 1.8s ease forwards; }
  .sk-tick path { stroke-dasharray: 1; stroke-dashoffset: 1; animation: sk-pen .5s ease-out forwards; }
  @keyframes sk-pen { to { stroke-dashoffset: 0 } }
  @keyframes sk-fade { 0%, 70% { opacity: 1 } 100% { opacity: 0 } }

  /* Ярмарка и Иней: две палитры, одна геометрия. */
  .sk-on[data-skin="market"] {
    --sk-surface: #2e2631; --sk-panel: #211a24; --sk-edge: #685364;
    --sk-accent: #ffc87c; --sk-on-accent: #321c23; --sk-ink: #fff2e1;
    --sk-ok: #9ad5a9; --sk-bad: #ffafab; --sk-font: var(--ds-sans); --sk-radius: 18px;
    --ds-paper: #211a24; --ds-card: #2e2631; --ds-ink: #fff2e1; --ds-ink2: #e4cbb8; --ds-ink3: #bb9da7;
    --ds-rule: #685364; --ds-rule2: #685364; --ds-ok: #9ad5a9;
  }
  .sk-on[data-skin="frost"] {
    background:#d3e8f2; --sk-surface:#f6fcffef; --sk-edge:#84adbf; --sk-accent:#195979; --sk-on-accent:#fff;
    --sk-panel:#edf8ff; --sk-ink:#103248; --sk-ok:#116346; --sk-bad:#9b3036; --sk-font:var(--ds-sans); --sk-radius:18px;
  }
  .sk-on:is([data-skin="market"],[data-skin="frost"]) {
    --sk-key-bg:var(--sk-surface); --sk-key-ink:var(--sk-ink); --sk-key-rule:var(--sk-edge); --sk-key-font:var(--ds-sans);
    --sk-key-r:12px; --sk-rule:var(--sk-edge); --chart-halo:var(--sk-panel); --sk-seg-r:5px;
  }
  .sk-on:is([data-skin="market"],[data-skin="frost"]) .ds-opt {
    color:var(--sk-ink); background:var(--sk-surface); border:1.5px solid var(--sk-edge); border-radius:var(--sk-radius); --edge:var(--sk-edge);
  }
  .sk-on:is([data-skin="market"],[data-skin="frost"]) .ds-opt:hover:not(:disabled) { border-color:var(--sk-accent); }
  .sk-on:is([data-skin="market"],[data-skin="frost"]) .ds-opt:is([aria-pressed=true],[aria-checked=true],.is-sel):not(:disabled) {
    background:color-mix(in srgb,var(--sk-accent) 17%,var(--sk-panel)); border-color:var(--sk-accent); box-shadow:0 2px 0 var(--sk-accent);
  }
  .sk-on:is([data-skin="market"],[data-skin="frost"]) .ds-btn:not(.ds-btn--ghost):not(.ds-btn--secondary):not(:disabled) {
    --b:var(--sk-accent); color:var(--sk-on-accent); border-radius:var(--sk-radius);
  }
  .sk-on:is([data-skin="market"],[data-skin="frost"]) .ln-foot { background:var(--sk-panel); border-color:var(--sk-edge); }
  .sk-market { background: radial-gradient(ellipse at 12% 9%, #ffbe7445, transparent 28%), radial-gradient(ellipse at 91% 16%, #a4475648, transparent 30%), linear-gradient(#211a24bc, #211a24ed 54%, #211a24), url('/winter-market.webp') center top / cover; }
  .sk-frost { background:radial-gradient(circle at 82% 23%, #fff4db 0 5%, transparent 5.3%), linear-gradient(#bcdbea,#e5f5fa 45%,#f6ede6 80%); }
  .sk-frost svg { position:absolute; left:0; bottom:0; width:100%; height:44%; }
  .sk-snow { position:absolute; inset:-214px -32px 0; opacity:.8;
    background:radial-gradient(circle at 10% 15%,white 1px,transparent 2px),radial-gradient(circle at 37% 33%,white 1.5px,transparent 2.5px),
      radial-gradient(circle at 18% 82%,white .8px,transparent 1.8px),radial-gradient(circle at 84% 65%,white 1px,transparent 2px),
      radial-gradient(circle at 55% 91%,white 1.6px,transparent 2.6px),radial-gradient(circle at 72% 11%,white .8px,transparent 1.6px);
    background-size:219px 214px; animation:sk-snow 9s linear infinite; }
  .sk-snow.far { opacity:.42; background-size:168px 214px; animation-duration:14s; animation-delay:-4s; }
  @keyframes sk-snow { 50% { transform:translate(18px,107px); } to { transform:translateY(214px); } }
  .sk-crystal { position:absolute; top:18%; font-size:34px; color:var(--sk-accent); text-shadow:0 0 12px var(--sk-panel); animation:sk-crystal 1.2s ease-out forwards; }
  @keyframes sk-crystal { from { opacity:0; transform:scale(.4); } 25% { opacity:1; } to { opacity:0; transform:translateY(-62px) rotate(90deg); } }

  /* ---------- Северное сияние ---------- */
  .sk-on[data-skin="aurora"] { background: #070B1F; }
  .sk-au { background: linear-gradient(180deg, #050816 0%, #0B1235 55%, #1A1450 100%); }
  .sk-au-stars { position: absolute; inset: 0; background-image: radial-gradient(1.2px 1.2px at 12% 18%, #fff, transparent), radial-gradient(1px 1px at 32% 8%, #fff, transparent),
    radial-gradient(1.4px 1.4px at 54% 24%, #fff, transparent), radial-gradient(1px 1px at 72% 12%, #fff, transparent), radial-gradient(1.2px 1.2px at 88% 30%, #fff, transparent),
    radial-gradient(1px 1px at 22% 42%, #fff, transparent), radial-gradient(1px 1px at 64% 46%, #fff, transparent), radial-gradient(1.3px 1.3px at 8% 70%, #fff, transparent),
    radial-gradient(1px 1px at 44% 64%, #fff, transparent), radial-gradient(1.2px 1.2px at 92% 66%, #fff, transparent); animation: sk-twinkle 5s ease-in-out infinite alternate; }
  @keyframes sk-twinkle { to { opacity: .55 } }
  /* сияние (пункт владельца 15.11: «на ПК выглядит ужасно, а сияние слишком яркое»): полосы — узкие ленты у верха
     неба, а не засветка полэкрана; высота — в пикселях, а не в процентах (на ПК лента была в 320 px и белила фон
     под текстом); под колонкой урока — тёмная подложка (.sk-au-veil), текст читается на ночном небе */
  .sk-au-band { position: absolute; left: -20%; width: 140%; height: clamp(70px, 16vh, 150px); filter: blur(36px); opacity: .32; mix-blend-mode: screen; border-radius: 50%;
    animation: sk-wave 16s ease-in-out infinite alternate; }
  .sk-au-band.a { top: 2%; background: linear-gradient(90deg, transparent, #2BE3A0 30%, #22C1E8 60%, transparent); }
  .sk-au-band.b { top: 10%; background: linear-gradient(90deg, transparent, #7B5CFF 35%, #2BE3A0 70%, transparent); animation-duration: 22s; animation-delay: -6s; opacity: .24; }
  .sk-au-band.c { top: 19%; background: linear-gradient(90deg, transparent, #22C1E8 40%, #C95CFF 75%, transparent); animation-duration: 28s; animation-delay: -12s; opacity: .18; }
  .sk-au-veil { position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(ellipse min(46%, 520px) 70% at 50% 45%, rgba(5,8,22,.55), rgba(5,8,22,.25) 70%, transparent); }
  @keyframes sk-wave { 0% { transform: translateX(-6%) skewY(-4deg) scaleY(.8) } 50% { transform: translateX(4%) skewY(3deg) scaleY(1.15) } 100% { transform: translateX(8%) skewY(-2deg) scaleY(.9) } }
  .sk-on[data-skin="aurora"] .ds-opt { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.2); border-radius: 18px; color: #EEF2FF; --edge: rgba(0,0,0,.3);
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
  .sk-on[data-skin="aurora"] .ds-opt:hover:not(:disabled) { background: rgba(255,255,255,.12); }
  .sk-on[data-skin="aurora"] .ds-opt[aria-pressed="true"], .sk-on[data-skin="aurora"] .ds-opt[aria-checked="true"], .sk-on[data-skin="aurora"] .ds-opt.is-sel { border-color: #2BE3A0; background: rgba(43,227,160,.14); box-shadow: 0 0 24px rgba(43,227,160,.28); }
  .sk-on[data-skin="aurora"] .ds-btn:not(.ds-btn--ghost):not(.ds-btn--secondary):not(:disabled) { --b: #2BE3A0; color: #05231A; border-radius: 18px; }
  .sk-on[data-skin="aurora"] .ln-foot { background: rgba(7,11,31,.82); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); border-top-color: rgba(255,255,255,.12); }
  .sk-star { position: absolute; top: 12%; width: 160px; height: 2px; border-radius: 2px; background: linear-gradient(90deg, rgba(255,255,255,0), #fff);
    box-shadow: 0 0 10px #fff; animation: sk-shoot 1.1s ease-out forwards; }
  @keyframes sk-shoot { from { transform: translate(-30vw, 0) rotate(18deg); opacity: 0 } 20% { opacity: 1 } to { transform: translate(70vw, 22vh) rotate(18deg); opacity: 0 } }

  /* ---------- во всех темах: ввод числа — поле ответа, цифровая клавиатура, калькулятор (пункт владельца 08.11) ---------- */
  .sk-on[data-skin="exchange"] { --sk-key-bg: rgba(8,26,18,.92); --sk-key-ink: #D7F5E6; --sk-key-rule: #1E5A3E; --sk-key-font: var(--ds-mono); --sk-key-r: 6px; }
  .sk-on[data-skin="mint"] { --sk-key-bg: linear-gradient(#FFFDF5, #FAF0D4); --sk-key-ink: #2A2112; --sk-key-rule: #C9A548; --sk-key-font: var(--ds-news, Georgia, serif); --sk-key-r: 4px; }
  .sk-on[data-skin="blueprint"] { --sk-key-bg: rgba(17,64,110,.92); --sk-key-ink: #EAF4FF; --sk-key-rule: rgba(234,244,255,.7); --sk-key-font: var(--ds-mono); --sk-key-r: 2px; }
  .sk-on[data-skin="aurora"] { --sk-key-bg: rgba(255,255,255,.08); --sk-key-ink: #EEF2FF; --sk-key-rule: rgba(255,255,255,.26); --sk-key-font: var(--ds-sans); --sk-key-r: 14px; }
  .sk-on[data-skin] .ds-key, .sk-on[data-skin] .ds-field, .sk-on[data-skin] .lp-calc-screen { background: var(--sk-key-bg); color: var(--sk-key-ink); border: 1.5px solid var(--sk-key-rule); border-radius: var(--sk-key-r); }
  .sk-on[data-skin] .ds-key { font-family: var(--sk-key-font); box-shadow: 0 3px 0 color-mix(in srgb, var(--sk-key-rule) 75%, transparent); }
  .sk-on[data-skin] .ds-key:hover:not(:disabled) { border-color: var(--sk-ok); }
  .sk-on[data-skin] .ds-key:active:not(:disabled) { box-shadow: 0 1px 0 color-mix(in srgb, var(--sk-key-rule) 75%, transparent); border-color: var(--sk-ok); }
  .sk-on[data-skin] .ds-key:disabled { opacity: .55; }
  .sk-on[data-skin] .ds-field.ds-num, .sk-on[data-skin] .lp-calc-screen { font-family: var(--sk-key-font); }
  .sk-on[data-skin] .ds-field:focus { border-color: var(--sk-ok); box-shadow: 0 0 0 1px var(--sk-ok); background: var(--sk-key-bg); }
  .sk-on[data-skin] .ds-field::placeholder { color: color-mix(in srgb, var(--sk-key-ink) 50%, transparent); }
  .sk-on[data-skin] .lp-calc-expr, .sk-on[data-skin] .cp-expr { color: color-mix(in srgb, var(--sk-key-ink) 70%, transparent); }
  .sk-on[data-skin] .lp-calc-val { color: var(--sk-ok); }
  .sk-on[data-skin="exchange"] .lp-calc-screen { box-shadow: inset 0 0 18px rgba(25,195,125,.12); }
  .sk-on[data-skin="mint"] .ds-key { box-shadow: inset 0 0 0 3px #FFFDF5, inset 0 0 0 4px rgba(154,116,19,.3), 0 3px 0 #B38A2E; }
  .sk-on[data-skin="mint"] .lp-calc-val { color: #7A5A0A; }
  .sk-on[data-skin="aurora"] .ds-key, .sk-on[data-skin="aurora"] .ds-field, .sk-on[data-skin="aurora"] .lp-calc-screen { -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }

  /* ---------- во всех темах: прогресс урока, вид задания, «Калькулятор», выключенная главная кнопка ---------- */
  .sk-on[data-skin] .ds-level-track i, .sk-on[data-skin] .ds-level-track button { background: color-mix(in srgb, var(--sk-rule) 50%, transparent); border-radius: var(--sk-seg-r, 3px); }
  .sk-on[data-skin] .ds-level-track .ok { background: var(--sk-ok); }
  .sk-on[data-skin] .ds-level-track .bad { background: repeating-linear-gradient(135deg, var(--sk-bad) 0 3px, color-mix(in srgb, var(--sk-bad) 30%, transparent) 3px 6px); }
  .sk-on[data-skin] .ds-level-track .cur { background: transparent; box-shadow: inset 0 0 0 1.5px var(--sk-ok); }
  .sk-on[data-skin] .ds-level-n { color: var(--sk-ink); font-family: var(--sk-font); opacity: .75; }
  .sk-on[data-skin] .ln-kind { color: var(--sk-ok); font-family: var(--sk-font); }
  .sk-on[data-skin] .ds-chip { background: var(--sk-panel); border-color: var(--sk-rule); color: var(--sk-ink); font-family: var(--sk-font); border-radius: var(--sk-radius); box-shadow: 0 2px 0 color-mix(in srgb, var(--sk-rule) 70%, transparent); }
  .sk-on[data-skin] .ds-chip[aria-pressed="true"] { border-color: var(--sk-ok); box-shadow: 0 0 0 1px var(--sk-ok); }
  .sk-on[data-skin] .ds-btn:not(.ds-btn--ghost):not(.ds-btn--secondary):disabled { background: color-mix(in srgb, var(--sk-panel) 82%, var(--sk-ink)); color: color-mix(in srgb, var(--sk-ink) 48%, transparent);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--sk-rule) 55%, transparent); border-radius: var(--sk-radius); }
  .sk-on[data-skin="exchange"] .ds-btn:disabled, .sk-on[data-skin="blueprint"] .ds-btn:disabled { font-family: var(--ds-mono); }
  .sk-on[data-skin="exchange"] { --sk-seg-r: 1px; } .sk-on[data-skin="blueprint"] { --sk-seg-r: 0; } .sk-on[data-skin="aurora"] { --sk-seg-r: 6px; }
  .sk-on[data-skin="aurora"] .ln-kind { text-shadow: 0 0 12px rgba(43,227,160,.55); }
  .sk-on[data-skin="mint"] .ln-kind { color: #9A7413; letter-spacing: .14em; }

  /* ---------- «Чертёж»: лист — рамка, штамп, крупный бледный чертёж; варианты — выноски «01», «02» ---------- */
  .sk-bp-frame { position: absolute; inset: 8px; border: 1.5px solid rgba(234,244,255,.34); box-shadow: inset 0 0 0 4px rgba(17,64,110,1), inset 0 0 0 5px rgba(234,244,255,.16); }
  .sk-bp-stamp { position: absolute; right: 14px; bottom: calc(var(--sk-foot, 92px) + 10px); display: grid; grid-template-columns: auto auto; border: 1.5px solid rgba(234,244,255,.42);
    font: 700 9.5px/1 var(--ds-mono); letter-spacing: .08em; color: rgba(234,244,255,.6); text-transform: uppercase; transition: opacity .2s; }
  .sk-bp-stamp span { padding: 4px 7px; border: .5px solid rgba(234,244,255,.3); }
  .sk-bp-stamp span:first-child { grid-column: 1 / -1; font-size: 10.5px; color: rgba(234,244,255,.75); }
  .sk-bp[data-tall="true"] .sk-bp-stamp { opacity: 0; }
  .sk-bp svg.sk-bp-plot { left: 50%; right: auto; top: 16%; bottom: auto; width: min(94vw, 640px); transform: translateX(-50%); opacity: .2; }
  .sk-on[data-skin="blueprint"] :has(> .ds-opt) { counter-reset: bp; }
  .sk-on[data-skin="blueprint"] .ds-opt { counter-increment: bp; position: relative; padding-left: 52px; }
  .sk-on[data-skin="blueprint"] .ds-opt::before { content: counter(bp, decimal-leading-zero); position: absolute; left: 0; top: 0; bottom: 0; width: 38px; display: grid; place-items: center;
    border-right: 1.5px solid rgba(234,244,255,.45); font: 700 12px var(--ds-mono); color: #FFD166; }
  .sk-on.sk-preview[data-skin="blueprint"] .ds-opt { padding-left: 38px; } .sk-on.sk-preview[data-skin="blueprint"] .ds-opt::before { width: 28px; font-size: 10px; }
  .sk-preview .sk-bp-stamp, .sk-preview .sk-mint-micro { display: none; }
  .sk-preview .sk-bp-frame { inset: 4px; }
  .sk-preview .sk-bp svg.sk-bp-plot { width: 120%; top: 4%; right: auto; bottom: auto; opacity: .24; }

  /* ---------- «Монетный двор»: банкнота — двойная золотая рамка с микротекстом ---------- */
  .sk-mint-frame { position: absolute; inset: 7px; border: 2px solid rgba(154,116,19,.42); border-radius: 6px; box-shadow: inset 0 0 0 3px rgba(251,245,230,.9), inset 0 0 0 4px rgba(154,116,19,.28); }
  .sk-mint-micro { position: absolute; left: 16px; right: 16px; overflow: hidden; white-space: nowrap; font: 700 6.5px/1 var(--ds-sans); letter-spacing: .32em; color: rgba(154,116,19,.5); }
  .sk-mint-micro.b { top: auto; bottom: calc(var(--sk-foot, 92px) + 4px); }

  /* ---------- «Северное сияние»: ярче, звёзд больше, внизу — горы и ели в отсвете ---------- */
  .sk-au-stars.b { background-image: radial-gradient(1px 1px at 6% 12%, #fff, transparent), radial-gradient(1px 1px at 18% 30%, #cfe, transparent), radial-gradient(1.2px 1.2px at 28% 22%, #fff, transparent),
    radial-gradient(1px 1px at 40% 36%, #fff, transparent), radial-gradient(1.1px 1.1px at 50% 6%, #def, transparent), radial-gradient(1px 1px at 60% 16%, #fff, transparent),
    radial-gradient(1px 1px at 76% 40%, #fff, transparent), radial-gradient(1.2px 1.2px at 82% 8%, #fff, transparent), radial-gradient(1px 1px at 96% 48%, #fff, transparent),
    radial-gradient(1px 1px at 14% 56%, #fff, transparent), radial-gradient(1px 1px at 36% 52%, #fff, transparent), radial-gradient(1px 1px at 70% 58%, #fff, transparent);
    animation-duration: 7s; animation-delay: -3s; }
  .sk-au-hills { position: absolute; left: 0; right: 0; bottom: calc(var(--sk-foot, 92px) - 2px); width: 100%; height: 120px; }
  /* ёлки — отдельно и в своих пропорциях: в общем растянутом рисунке гор они на ПК сплющивались в блины */
  .sk-au-tree { position: absolute; bottom: calc(var(--sk-foot, 92px) + 8px); width: 26px; height: 34px; }

  /* ---------- во всех темах: проверенный ответ — зелёный или красный, поверх стиля темы ---------- */
  .sk-on[data-skin] .ds-opt.right { border-color: #2BD67B; background-color: rgba(43,214,123,.16); box-shadow: 0 0 0 1px #2BD67B; color: var(--sk-ink); }
  .sk-on[data-skin] .ds-opt.wrong { border-color: #F0505A; background-color: rgba(240,80,90,.14); box-shadow: 0 0 0 1px #F0505A; color: var(--sk-ink); }
  .sk-on[data-skin="mint"] .ds-opt.right { border-color: #2E8B57; background-image: none; background-color: #E3F4E1; box-shadow: inset 0 0 0 4px #F4FBF3, 0 3px 0 #2E8B57; }
  .sk-on[data-skin="mint"] .ds-opt.wrong { border-color: #B8423A; background-image: none; background-color: #FBE7E3; box-shadow: inset 0 0 0 4px #FDF4F2, 0 3px 0 #B8423A; }
  .sk-on[data-skin] .ds-opt.right::after { color: #2BD67B; } .sk-on[data-skin] .ds-opt.wrong::after { color: #F0505A; }
  .sk-on[data-skin="mint"] .ds-opt.right::after { color: #2E8B57; } .sk-on[data-skin="mint"] .ds-opt.wrong::after { color: #B8423A; }
  /* свеча «Биржи» растёт у края, вне текста: на телефоне — у края экрана, на широком — рядом с колонкой урока */
  .sk-candle.l { left: max(6px, calc(50% - 420px)); } .sk-candle.r { right: max(6px, calc(50% - 420px)); }
  .sk-candle.l b { left: 0; transform: none; } .sk-candle.r b { left: auto; right: 0; transform: none; }

  /* ---------- во всех темах: панели урока — в цветах, рамке и шрифте темы (docs/mechanics.md) ---------- */
  .sk-on[data-skin="exchange"] { --sk-panel: #07160F; --sk-rule: #1E5A3E; --sk-ok: #19C37D; --sk-bad: #F0505A; --sk-font: var(--ds-mono); --sk-radius: 6px; }
  .sk-on[data-skin="mint"] { --sk-panel: #FFFBEE; --sk-rule: #C9A548; --sk-ok: #2E8B57; --sk-bad: #B8423A; --sk-font: var(--ds-news, Georgia, serif); --sk-radius: 4px; }
  .sk-on[data-skin="blueprint"] { --sk-panel: #0D345C; --sk-rule: rgba(234,244,255,.5); --sk-ok: #7CE0A3; --sk-bad: #FF8A7A; --sk-font: var(--ds-mono); --sk-radius: 2px; }
  .sk-on[data-skin="aurora"] { --sk-panel: rgba(12,16,44,.95); --sk-rule: rgba(255,255,255,.22); --sk-ok: #2BE3A0; --sk-bad: #FF6B8B; --sk-font: var(--ds-sans); --sk-radius: 18px; }
  /* нижняя панель и панель ответа — над откликом темы (свеча не ложится на разбор) */
  .sk-on[data-skin] .ln-foot { position: relative; z-index: 6; }
  .sk-on[data-skin] .ds-answer { background: var(--sk-panel); border-top: 2px solid var(--sk-rule); border-radius: var(--sk-radius) var(--sk-radius) 0 0; color: var(--sk-ink); }
  .sk-on[data-skin] .ds-answer.ok { border-top-color: var(--sk-ok); background: linear-gradient(color-mix(in srgb, var(--sk-ok) 13%, transparent), transparent 75%), var(--sk-panel); }
  .sk-on[data-skin] .ds-answer.bad { border-top-color: var(--sk-bad); background: linear-gradient(color-mix(in srgb, var(--sk-bad) 13%, transparent), transparent 75%), var(--sk-panel); }
  .sk-on[data-skin] .ds-answer-say, .sk-on[data-skin] .ds-answer-stamp { font-family: var(--sk-font); }
  .sk-on[data-skin] .ds-answer.ok .ds-answer-say, .sk-on[data-skin] .ds-answer.ok .ds-answer-stamp { color: var(--sk-ok); }
  .sk-on[data-skin] .ds-answer.bad .ds-answer-say, .sk-on[data-skin] .ds-answer.bad .ds-answer-stamp { color: var(--sk-bad); }
  .sk-on[data-skin="aurora"] .ds-answer, .sk-on[data-skin="aurora"] .ln-term-sheet, .sk-on[data-skin="aurora"] .ds-sheet { -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
  /* словарь по нажатию на слово и шторки поверх урока («Сообщить об ошибке») */
  .sk-on[data-skin] .ln-term-sheet, .sk-on[data-skin] .ds-sheet { background: var(--sk-panel); border-top: 2px solid var(--sk-rule); border-radius: var(--sk-radius) var(--sk-radius) 0 0; color: var(--sk-ink); }
  .sk-on[data-skin] .ln-term-sheet .ds-eyebrow, .sk-on[data-skin] .ds-sheet .ds-eyebrow { color: var(--sk-ok); font-family: var(--sk-font); }
  .sk-on[data-skin="exchange"] .ln-term-sheet .ds-h2, .sk-on[data-skin="exchange"] .ds-sheet .ds-h2, .sk-on[data-skin="blueprint"] .ln-term-sheet .ds-h2, .sk-on[data-skin="blueprint"] .ds-sheet .ds-h2 { font-family: var(--sk-font); }
  .sk-on[data-skin] .ds-sheet textarea, .sk-on[data-skin] .ds-sheet input { background: color-mix(in srgb, var(--sk-panel) 70%, #000); border-color: var(--sk-rule); color: var(--sk-ink); border-radius: var(--sk-radius); }
  /* «Газета» — в «Монетном дворе» остаётся старой газетой: она и так из той же бумаги */
  .sk-on[data-skin]:not([data-skin="mint"]) .tb-news { background: var(--sk-panel); border-color: var(--sk-rule); color: var(--sk-ink); border-radius: var(--sk-radius); }
  .sk-on[data-skin]:not([data-skin="mint"]) .tb-news-mast { color: var(--sk-ok); border-bottom-color: var(--sk-rule); font-family: var(--sk-font); }
  .sk-on[data-skin]:not([data-skin="mint"]) .tb-news-head { font-family: var(--sk-font); }
  .sk-on[data-skin="exchange"] .tb-news-mast { font-size: 0; }
  .sk-on[data-skin="exchange"] .tb-news-mast::after { content: '▸ ЛЕНТА НОВОСТЕЙ · ВЕСТНИК'; font-size: 12px; letter-spacing: .12em; }

  /* ---------- превью в лавке: тот же фон и те же кнопки, в карточке ---------- */
  .sk-on[data-skin="exchange"] { --sk-ink: #D7F5E6; } .sk-on[data-skin="mint"] { --sk-ink: #2A2112; }
  .sk-on[data-skin="blueprint"] { --sk-ink: #EAF4FF; } .sk-on[data-skin="aurora"] { --sk-ink: #EEF2FF; }
  .sk-preview { position: relative; isolation: isolate; overflow: hidden; width: 100%; height: 148px; border-radius: 10px; text-align: left; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
  .sk-pv-body { position: relative; display: grid; gap: 6px; padding: 11px 12px; }
  .sk-pv-q { font: 700 12.5px/1.3 var(--ds-sans); color: var(--sk-ink); }
  .sk-on.sk-preview .ds-opt { margin: 0; padding: 6px 10px; font-size: 12px; line-height: 1.3; pointer-events: none; animation: none; }
  .sk-preview[data-skin="mint"] .ds-opt { padding-left: 26px; } .sk-preview[data-skin="mint"] .ds-opt::before { left: 9px; font-size: 11px; }
  .sk-on.sk-preview .ds-btn { justify-self: end; min-height: 0; padding: 5px 14px; font-size: 12px; border-radius: 9px; box-shadow: 0 2px 0 var(--edge); pointer-events: none; }
  .sk-preview[data-skin="exchange"] .ds-btn, .sk-preview[data-skin="blueprint"] .ds-btn { border-radius: 4px; }
  .sk-preview .sk-ex-tape { bottom: 4px; font-size: 12px; }
  .sk-preview .sk-mint-rose { width: 230px; height: 230px; right: -80px; top: -50px; opacity: .22; }
  .sk-preview .sk-mint-rose.b { width: 150px; height: 150px; left: -70px; right: auto; top: auto; bottom: -70px; }
  .sk-preview .sk-bp svg { width: 64%; right: -8px; bottom: 2px; }
  .sk-preview .sk-au-band { filter: blur(18px); }

  @media (prefers-reduced-motion: reduce) { .ln-skin *, .ln-skin { animation: none !important; } .ln-skin-fx { display: none; } }
`;

function Rosette({ color = '#9A7413' }) {
  // гильош: двадцать четыре эллипса вокруг центра — как на банкноте
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => <ellipse key={i} cx="0" cy="0" rx="92" ry="34" fill="none" stroke={color} strokeWidth=".6" transform={`rotate(${i * 7.5})`} />)}
      {Array.from({ length: 12 }, (_, i) => <ellipse key={`b${i}`} cx="0" cy="0" rx="58" ry="20" fill="none" stroke={color} strokeWidth=".5" transform={`rotate(${i * 15 + 3})`} />)}
      <circle r="96" fill="none" stroke={color} strokeWidth="1.2" /><circle r="99" fill="none" stroke={color} strokeWidth=".5" />
    </svg>
  );
}

/* высота нижней панели урока — для ленты «Биржи»: лента стоит над панелью, высокая панель ответа её прячет */
function useFootHeight(ref, on) {
  useEffect(() => {
    const el = ref.current;
    const root = el && el.closest('.ln-overlay');
    if (!on || !root || typeof ResizeObserver === 'undefined') return undefined;
    let foot = null; let raf = 0;
    const ro = new ResizeObserver(() => measure());
    const measure = () => {
      const f = root.querySelector('.ln-foot');
      if (f !== foot) { if (foot) ro.unobserve(foot); foot = f; if (f) ro.observe(f); }
      const h = f ? Math.round(f.getBoundingClientRect().height) : 0;
      el.style.setProperty('--sk-foot', `${h}px`);
      el.dataset.tall = h > 170 ? 'true' : 'false';
    };
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); });
    mo.observe(root, { childList: true, subtree: true });
    measure();
    return () => { mo.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, [ref, on]);
}

function Backdrop({ k, preview = false }) {
  const exRef = useRef(null);
  // высота нижней панели: над ней — лента «Биржи», штамп «Чертежа», горы «Сияния», микротекст «Монетного двора»
  useFootHeight(exRef, !preview);
  const dust = useMemo(() => Array.from({ length: preview ? 8 : 18 }, (_, i) => ({ left: `${(i * 37) % 100}%`, t: `${11 + (i % 5) * 2}s`, d: `${-(i * 1.7)}s`, x: `${((i % 3) - 1) * 40}px` })), []);
  if (k === 'market' || k === 'frost') return (
    <div ref={exRef} className={`ln-skin sk-${k}`} data-testid={preview ? undefined : 'lesson-skin'} data-skin={k} aria-hidden="true">
      {k === 'frost' && <svg viewBox="0 0 600 200" preserveAspectRatio="none">
        <path fill="#b4d4df" d="M0 44 Q90 0 215 73 T470 63 Q550 42 600 59 V200 H0Z" />
        <path fill="#d2e7f1" d="M0 88 C123 158 366 10 600 110 V200 H0Z" />
        <path fill="#f7fcff" d="M0 109 Q132 84 265 133 T600 112 V200 H0Z" />
      </svg>}
      <div className="sk-snow far" /><div className="sk-snow" />
    </div>
  );
  if (k === 'exchange') {
    return (
      <div ref={exRef} className="ln-skin sk-ex" data-testid={preview ? undefined : 'lesson-skin'} data-skin="exchange">
        <svg className="sk-ex-chart a" viewBox="0 0 200 100" preserveAspectRatio="none"><polyline points={walkPts(40, 7, 14)} fill="none" stroke="#19C37D" strokeWidth=".5" vectorEffect="non-scaling-stroke" /></svg>
        <svg className="sk-ex-chart b" viewBox="0 0 200 100" preserveAspectRatio="none"><polyline points={walkPts(30, 91, 18)} fill="none" stroke="#F0505A" strokeWidth=".5" vectorEffect="non-scaling-stroke" /></svg>
        <div className="sk-ex-tape">{TICKER.repeat(6)}</div>
      </div>
    );
  }
  if (k === 'mint') {
    return (
      <div ref={exRef} className="ln-skin sk-mint" data-testid={preview ? undefined : 'lesson-skin'} data-skin="mint">
        <div className="sk-mint-frame" />
        <div className="sk-mint-micro b">{MICRO.repeat(8)}</div>
        <div className="sk-mint-rose"><Rosette /></div>
        <div className="sk-mint-rose b"><Rosette /></div>
        {dust.map((d, i) => <i key={i} className="sk-dust" style={{ left: d.left, '--t': d.t, '--d': d.d, '--x': d.x }} />)}
      </div>
    );
  }
  if (k === 'blueprint') {
    return (
      <div ref={exRef} className="ln-skin sk-bp" data-testid={preview ? undefined : 'lesson-skin'} data-skin="blueprint">
        <div className="sk-bp-frame" />
        <div className="sk-bp-stamp" data-testid={preview ? undefined : 'skin-bp-stamp'}><span>Инфляция · рынок</span><span>Лист 1</span><span>М 1:1</span></div>
        <svg className="sk-bp-plot" viewBox="0 0 300 220" fill="none" stroke="#EAF4FF" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
          <path className="draw" pathLength="1" d="M30 200 V20 M30 200 H290" />
          <path className="draw b" pathLength="1" d="M45 40 C110 80 170 140 270 190" />
          <path className="draw c" pathLength="1" d="M45 190 C110 150 170 90 270 35" />
          <path className="draw d" pathLength="1" d="M157 112 V200 M30 112 H157" strokeDasharray="4 4" />
          <circle className="draw d" pathLength="1" cx="157" cy="112" r="30" />
        </svg>
      </div>
    );
  }
  return (
    <div ref={exRef} className="ln-skin sk-au" data-testid={preview ? undefined : 'lesson-skin'} data-skin="aurora">
      <div className="sk-au-stars" /><div className="sk-au-stars b" />
      <div className="sk-au-band a" /><div className="sk-au-band b" /><div className="sk-au-band c" />
      {!preview && <div className="sk-au-veil" />}
      {!preview && (
        /* холмы — плавные, сплошного цвета: прежние ломаные с бирюзовой «кромкой»-градиентом, растянутые на ширину экрана, давали
           на вершинах странные бирюзовые треугольники (пункт владельца 16.11, вечер) */
        <svg className="sk-au-hills" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true" data-testid="skin-au-hills">
          <path d="M0 66 C30 52 52 46 84 50 C118 54 132 34 168 38 C204 42 222 60 256 54 C290 48 312 36 346 42 C372 46 388 56 400 58 V120 H0 Z" fill="#0B1235" opacity=".9" />
          <path d="M0 88 C40 78 70 82 104 86 C140 90 166 76 204 80 C240 84 262 92 298 88 C334 84 362 78 400 84 V120 H0 Z" fill="#080D29" />
        </svg>
      )}
      {!preview && [6, 14, 22, 78, 86, 94].map((x, i) => (
        <svg key={i} className="sk-au-tree" style={{ left: `calc(${x}% - 13px)`, transform: `scale(${0.8 + (i % 3) * 0.15})`, transformOrigin: '50% 100%' }} viewBox="0 0 26 34" aria-hidden="true" data-testid="skin-au-tree">
          <path d="M13 0 L5 14 h4 L2 26 h22 l-7 -12 h4 Z M11 26 h4 v8 h-4 Z" fill="#050816" />
        </svg>
      ))}
    </div>
  );
}

// отклик на ответ: короткий эффект поверх урока, сам исчезает
function Fx({ k, preview }) {
  const [list, setList] = useState([]);
  const [fired, setFired] = useState(0);
  const reduced = useReducedMotion();
  const seq = useRef(0);
  useEffect(() => {
    if (preview || reduced) return undefined;
    const on = (e) => {
      const ok = !!(e.detail && e.detail.ok);
      const id = (seq.current += 1);
      const x = 15 + Math.random() * 70;
      setList((l) => [...l.slice(-3), { id, ok, x }]);
      setFired((n) => n + 1);
      setTimeout(() => setList((l) => l.filter((f) => f.id !== id)), 1900);
    };
    window.addEventListener(ANSWER_EVENT, on);
    return () => window.removeEventListener(ANSWER_EVENT, on);
  }, [preview, reduced]);
  return (
    <div className="ln-skin-fx" aria-hidden="true" data-testid="lesson-skin-fx" data-count={list.length} data-fired={fired}>
      {list.map((f) => {
        if (k === 'market' || k === 'frost') return f.ok ? <span key={f.id} className="sk-crystal" style={{ left: `${f.x}%` }}>{k === 'market' ? '✦' : '❄︎'}</span> : null;
        if (k === 'exchange') return <span key={f.id} className={`sk-candle ${f.ok ? 'up' : 'down'} ${f.x < 50 ? 'l' : 'r'}`} style={{ bottom: `${22 + (f.x % 30)}%` }}><b>{f.ok ? '▲ +2' : '▼'}</b></span>;
        if (k === 'mint') return <span key={f.id} className={`sk-coin${f.ok ? '' : ' miss'}`} style={{ left: `calc(${f.x}% - 32px)` }}>₭</span>;
        if (k === 'blueprint') return f.ok ? <svg key={f.id} className="sk-tick" viewBox="0 0 120 90" style={{ left: `calc(${f.x}% - 60px)`, top: '18%' }}><path pathLength="1" d="M12 50 L44 78 L110 10" fill="none" stroke="#FF6B4A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg> : null;
        return f.ok ? <span key={f.id} className="sk-star" style={{ left: `${f.x - 30}%` }} /> : null;
      })}
    </div>
  );
}

export function LessonSkin({ id, preview = false }) {
  const s = SKINS[id];
  if (!s) return null;
  return <><Backdrop k={s.key} preview={preview} /><Fx k={s.key} preview={preview} /></>;
}

/* превью темы на витрине: живой фон и «урок в миниатюре» — вопрос, два варианта (один выбран)
   и главная кнопка в стиле темы; ничего не нажимается. Стили (SKIN_CSS) кладёт тот, кто показывает превью. */
export function SkinPreview({ id }) {
  const s = SKINS[id];
  if (!s) return null;
  return (
    <div className="sk-on sk-preview" data-skin={s.key} data-testid="skin-preview" aria-hidden="true">
      <Backdrop k={s.key} preview />
      <div className="sk-pv-body">
        <div className="sk-pv-q">Цена кофе выросла. Спрос…</div>
        <span className="ds-opt">вырастет</span>
        <span className="ds-opt is-sel">упадёт</span>
        <span className="ds-btn">Проверить</span>
      </div>
    </div>
  );
}

