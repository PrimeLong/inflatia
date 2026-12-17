/* БИБЛИОТЕКА ПРОФИЛЯ (docs/mechanics.md, «Профиль»): книжная полка — целые абзацы из книг сверх цитат
   урока (src/learn/shelf.js) — и галерея персоналий (src/learn/people.js). Книга на полке — корешок
   цвета книги; закрытая — пунктиром с замком и подсказкой, что её откроет; прочитанная — с закладкой-
   ляссе и галочкой. Касание — книга во весь экран: обложка, оглавление, отрывки с буквицей, «Подумайте»
   после каждого, в конце — «Отметить прочитанной» (после — штамп «Прочитано» с датой). Книгу можно слушать:
   под обложкой — проигрыватель (запись public/books/<id>.mp3, без неё — голос браузера по абзацам), у
   каждого отрывка — «слушать отсюда», звучащий отрывок отмечен; ушли от проигрывателя вниз — внизу
   экрана мини-проигрыватель. Место, где остановились, и скорость запоминаются. Галерея — портреты в
   рамах: знакомые — в цвете, остальные — силуэтом; касание знакомого — карточка с главной идеей.
   Отдельный ленивый чанк: тексты книг не грузятся, пока профиль не открыт. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Lock, BookOpen, Lightbulb, Check, Play, Pause, RotateCcw, RotateCw, Volume1, Volume2, VolumeX, ArrowUp, ArrowLeft, ChevronRight, MessageCircle } from 'lucide-react';
import { BookArt } from './book-art.jsx';
import { bookProgress, readingPace, saveBookPosition, saveBookVisit, subscribeBookProgress } from './learn/book-progress.js';
import { Audio } from './MacroSimulator.jsx';
import { Card, IconButton, Sheet, Button, TopBar } from './ds.jsx';
import { shelfBooks, BOOK_BY_ID, wordsIn, bookReadAt, bookSpeech, speechSeconds, readLockSeconds } from './learn/shelf.js';
import { useBookPlayer, MiniPlayer, MINI_CSS, clock, rateText, Bars } from './learn-bookdock.jsx';
import { bookPlayer, getState as getBookState, canSetVolume } from './learn/book-player.js';
import { plural } from './lib/plural.js';
import { markBook, XP } from './textbook/learn-state.js';
import { fullDate } from './learn/collections.js';
import { galleryOf, PEOPLE } from './learn/people.js';
import { UNIT_BY_ID } from './learn/course-core.js';
import { READING_BY_UNIT, readingAuthorId } from './learn/reading.js';
import { cachedPhoto } from './learn/portraits.js';
import { askState, preloadAsk } from './ask-on.js';
import { loadAccount } from './account.jsx';
import { buyAskPack } from './ask-pack.js';
import { PEOPLE_BY_UNIT } from './learn/people.js';
import { placeOf } from './ds-tokens.js';
import { Portrait, PEOPLE_CSS, PhotoCredit } from './learn-people.jsx';
import { ReportFlag, REPORT_CSS, BOOK_REASONS } from './learn-report.jsx';

const CSS = `
  .lb-shelf { position: relative; display: flex; align-items: flex-end; gap: 6px; padding: 14px 10px 0; margin: 10px 0 18px; min-height: 164px; overflow-x: auto; scrollbar-width: thin; }
  .lb-plank { height: 12px; margin: -18px 0 14px; border-radius: 3px; background: linear-gradient(#b08a5c, #8a6a44); box-shadow: 0 6px 12px -6px rgba(0,0,0,.4); }
  .ds-dark .lb-plank { background: linear-gradient(#6b5236, #4a3826); }
  .lb-book { position: relative; flex: none; width: var(--w, 40px); height: var(--h, 140px); border: 0; border-radius: 4px 4px 2px 2px; cursor: pointer; color: #fff; padding: 0;
    display: flex; align-items: center; justify-content: center; transform-origin: bottom center; transition: transform .2s cubic-bezier(.3, 1.4, .5, 1);
    background: linear-gradient(90deg, rgba(0,0,0,.2), transparent 18%, transparent 80%, rgba(0,0,0,.25)), var(--b); box-shadow: inset 0 0 0 1px rgba(0,0,0,.12), 0 2px 0 rgba(0,0,0,.08); }
  .lb-slot { flex: none; width: var(--w, 40px); height: var(--h, 140px); }
  .lb-slot:hover .lb-book:not(.locked), .lb-book:focus-visible:not(.locked) { transform: translateY(-8px) rotate(-2deg); }
  .lb-book span { writing-mode: vertical-rl; transform: rotate(180deg); font: 700 12.5px var(--ds-head); letter-spacing: .03em; white-space: nowrap; max-height: calc(var(--h, 140px) - 34px); overflow: hidden; text-overflow: ellipsis; }
  .lb-book::before, .lb-book::after { content: ''; position: absolute; left: 4px; right: 4px; height: 2px; background: rgba(255,255,255,.5); }
  .lb-book::before { top: 12px; } .lb-book::after { bottom: 12px; }
  .lb-book.locked { cursor: pointer; background: color-mix(in srgb, var(--b) 7%, transparent); border: 2px dashed color-mix(in srgb, var(--b) 40%, var(--ds-rule)); box-shadow: none; color: color-mix(in srgb, var(--b) 40%, var(--ds-ink)); }
  .lb-book.locked::before, .lb-book.locked::after { display: none; }
  .lb-book.locked svg { position: absolute; bottom: 8px; }
  .lb-book.locked span { margin-bottom: 22px; max-height: calc(var(--h, 140px) - 56px); }
  /* прочитанная: закладка-ляссе торчит над корешком, внизу — золотая печатка с галочкой */
  .lb-book.read span { margin-bottom: 24px; max-height: calc(var(--h, 140px) - 58px); }
  .lb-ribbon { position: absolute; top: -12px; right: 7px; width: 9px; height: 30px; background: linear-gradient(90deg, #B8860B, #E9C25A 55%, #C99A2E); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%); }
  .lb-tick { position: absolute; bottom: 19px; left: 50%; width: 20px; height: 20px; margin-left: -10px; border-radius: 50%; display: grid; place-items: center; background: #E9C25A; color: #4A3200; box-shadow: 0 0 0 2px rgba(255,255,255,.55); }
  .lb-book.fresh .lb-ribbon { animation: lb-drop .6s cubic-bezier(.3, 1.5, .5, 1) .2s backwards; }
  .lb-book.fresh .lb-tick { animation: lb-pop .5s cubic-bezier(.3, 1.6, .5, 1) .45s backwards; }
  @keyframes lb-drop { from { transform: translateY(-16px); opacity: 0 } }
  @keyframes lb-pop { from { transform: scale(0); opacity: 0 } }
  .lb-end { margin-top: 30px; text-align: center; }
  .lb-talk { margin: 34px 0 0; padding: 16px; border-radius: 20px; display: grid; grid-template-columns: auto 1fr; gap: 12px 14px; align-items: center;
    background: color-mix(in srgb, var(--b) 8%, var(--ds-card)); border: 1px solid color-mix(in srgb, var(--b) 30%, var(--ds-rule2)); text-align: left; }
  .lb-talk-face { width: 64px; height: 64px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: var(--b); color: #fff;
    font: 700 22px var(--ds-head); box-shadow: 0 0 0 3px var(--ds-card), 0 0 0 4px color-mix(in srgb, var(--b) 50%, transparent); }
  .lb-talk-face img { width: 100%; height: 100%; object-fit: cover; filter: grayscale(.25) sepia(.15); }
  .lb-talk-t b { display: block; font: 700 18px/1.25 var(--ds-head); margin-bottom: 3px; }
  .lb-talk-t span { display: block; font: 14.5px/1.45 var(--ds-sans); color: var(--ds-ink2); }
  .lb-talk-t .lb-talk-why { margin-top: 6px; color: var(--ds-ink3); font-size: 13.5px; }
  .lb-talk > .ds-btn { grid-column: 1 / -1; justify-self: start; }
  .lb-stamp { display: inline-flex; align-items: center; gap: 8px; padding: 8px 18px; border: 2.5px solid var(--b); border-radius: 10px; color: var(--b); font: 700 15px var(--ds-sans); letter-spacing: .08em; text-transform: uppercase; transform: rotate(-3deg); }
  .ds-dark .lb-stamp { color: color-mix(in srgb, var(--b) 45%, #fff); border-color: color-mix(in srgb, var(--b) 45%, #fff); }
  .lb-wait { margin-top: 8px; font: 13px/1.4 var(--ds-sans); color: var(--ds-ink3); font-variant-numeric: tabular-nums; }
  .lb-xp { margin-top: 10px; font: 700 14px var(--ds-sans); color: var(--b); animation: lb-xp .5s .25s ease-out backwards; }
  .ds-dark .lb-xp { color: color-mix(in srgb, var(--b) 45%, #fff); }
  @keyframes lb-xp { from { opacity: 0; transform: translateY(6px) } }
  .lb-stamp.fresh { animation: lb-stamp .5s cubic-bezier(.3, 1.4, .5, 1) backwards; }
  .lb-stamp small { font: 600 13px var(--ds-sans); letter-spacing: 0; text-transform: none; opacity: .85; }
  @keyframes lb-stamp { from { transform: rotate(-3deg) scale(1.8); opacity: 0 } }
  /* галерея — одной лентой: сначала знакомые, дальше силуэты; листается вбок */
  /* ГАЛЕРЕЯ ПЕРСОНАЛИЙ — альбом марок (пункт владельца 16.11, вечер: «людей много — нужна настоящая галерея, как с марками»).
     В профиле — четыре марки и «ещё», как у других коллекций; «Все» открывает альбом: лист на каждый юнит, марки-портреты
     с перфорацией в «кляссерах», не встреченные — пустые ячейки с силуэтом. */
  .lb-gal-head { display: flex; align-items: center; gap: 8px; }
  .lb-gal-head .ds-h3 { flex: 1; }
  .lb-all { display: inline-flex; align-items: center; gap: 2px; height: 32px; padding: 0 6px 0 12px; border: 0; border-radius: 999px; background: none; color: var(--ds-ink2); font: 700 14px var(--ds-sans); cursor: pointer; }
  .lb-all:hover { background: var(--ds-card2); }
  .lb-gal-track { height: 6px; border-radius: 3px; background: var(--ds-card2); margin: 8px 0 12px; overflow: hidden; }
  .lb-gal-track i { display: block; height: 100%; border-radius: 3px; background: #8A5A2B; }
  .lb-gal { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) 42px; gap: 6px; align-items: start; }
  .lb-gal-more { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 90px; height: 100%; border: 2px dashed var(--ds-rule2); border-radius: 14px;
    background: none; color: var(--ds-ink2); font: 700 13px var(--ds-sans); cursor: pointer; }
  .lb-gal-more:hover { background: var(--ds-card2); }
  .lb-ps { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; padding: 4px 0; border: 0; background: none; cursor: pointer; color: var(--ds-ink); font: 700 12px/1.2 var(--ds-head); text-align: center; }
  .lb-ps > * { transition: transform .18s ease; }
  .lb-ps:hover > .lb-ps-st { transform: translateY(-2px) rotate(var(--tilt, 0deg)); }
  .lb-ps > b { max-width: 100%; overflow-wrap: break-word; hyphens: auto; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .lb-ps > small { font: 500 11.5px var(--ds-mono); color: var(--ds-ink3); margin-top: -3px; }
  .lb-ps-st { display: block; transform: rotate(var(--tilt, 0deg)); filter: drop-shadow(0 1px 1px rgba(40, 25, 10, .3)) drop-shadow(0 3px 5px rgba(40, 25, 10, .12)); }
  .lb-ps-perf { display: block; padding: 4px; background: #FFFBF1;
    -webkit-mask: radial-gradient(circle at center, #0000 2.1px, #000 2.6px) -3.5px -3.5px / 7px 7px round, linear-gradient(#000 0 0) content-box;
    mask: radial-gradient(circle at center, #0000 2.1px, #000 2.6px) -3.5px -3.5px / 7px 7px round, linear-gradient(#000 0 0) content-box; }
  .lb-ps-fr { display: block; width: 64px; height: 78px; padding: 4px; background: color-mix(in srgb, var(--u) 14%, #FFFBF1);
    box-shadow: inset 0 0 0 1.5px var(--u), inset 0 0 0 3px #FFFBF1, inset 0 0 0 3.7px color-mix(in srgb, var(--u) 50%, #FFFBF1); }
  .lb-ps-fr .pp-pic { width: 100%; height: 100%; border-radius: 2px; overflow: hidden; position: relative; background: var(--ds-card2); }
  .lb-ps-fr .pp-pic img, .lb-ps-fr .pp-pic svg { width: 100%; height: 100%; object-fit: cover; display: block; }
  .ds-dark .lb-ps-perf { background: #EFE6D2; }
  .lb-ps[data-met="false"] { color: var(--ds-ink3); }
  .lb-ps[data-met="false"] .lb-ps-st { filter: none; }
  .lb-ps[data-met="false"] .lb-ps-perf { background: var(--ds-card2); }
  .lb-ps[data-met="false"] .lb-ps-fr { background: var(--ds-card2); box-shadow: inset 0 0 0 1.5px var(--ds-rule2), inset 0 0 0 3px var(--ds-card2), inset 0 0 0 3.7px var(--ds-rule); }
  .lb-ps[data-met="false"] .pp-pic { opacity: .4; filter: grayscale(1); }
  .lb-ps.big .lb-ps-fr { width: 92px; height: 112px; padding: 5px; }
  /* альбом: лист на юнит — «кляссер» с полосами-кармашками, в которых стоят марки */
  .lb-alb-top { display: flex; align-items: baseline; gap: 8px; margin-top: 10px; }
  .lb-alb-sheet { position: relative; margin: 16px 0 0; padding: 12px 12px 6px; border-radius: 16px; background: var(--ds-card); border: 1px solid var(--ds-rule);
    box-shadow: 0 1px 0 var(--ds-rule), 0 8px 18px -12px var(--ds-shade); animation: lb-sheet-in .4s cubic-bezier(.2,.9,.3,1) both; animation-delay: calc(min(var(--i, 0), 8) * 50ms); }
  @keyframes lb-sheet-in { from { opacity: 0; transform: translateY(10px); } }
  .lb-alb-h { display: flex; align-items: center; gap: 10px; padding-bottom: 8px; margin-bottom: 4px; border-bottom: 1.5px solid color-mix(in srgb, var(--u) 45%, var(--ds-rule)); }
  .lb-alb-h i { flex: none; width: 10px; height: 34px; border-radius: 3px; background: var(--u); }
  .lb-alb-h div { flex: 1; min-width: 0; }
  .lb-alb-h b { display: block; font: 700 17px/1.2 var(--ds-head); color: color-mix(in srgb, var(--u) 70%, var(--ds-ink)); }
  .lb-alb-h small { display: block; font-size: 12.5px; color: var(--ds-ink3); margin-top: 1px; }
  .lb-alb-h span { font: 700 13px var(--ds-mono); color: var(--ds-ink2); white-space: nowrap; }
  .ds-dark .lb-alb-h b { color: color-mix(in srgb, var(--u) 45%, #fff); }
  .lb-alb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(108px, 1fr)); gap: 10px 6px; padding: 6px 0;
    background: repeating-linear-gradient(to bottom, transparent 0 168px, color-mix(in srgb, var(--u) 22%, transparent) 168px 170px, transparent 170px 178px); }
  @media (prefers-reduced-motion: reduce) { .lb-alb-sheet, .lb-ps > * { animation: none !important; transition: none !important; } }
  .lb-reader { position: fixed; inset: 0; z-index: 320; overflow-y: auto; overscroll-behavior: contain; background: var(--ds-paper); color: var(--ds-ink); }
  .lb-top { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: color-mix(in srgb, var(--ds-paper) 88%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--ds-rule2); }
  .lb-top b { flex: 1; min-width: 0; font: 700 15px var(--ds-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lb-page { max-width: 680px; margin: 0 auto; padding: 22px 18px 120px; }
  .lb-contents { margin: 0 0 16px; border-block: 1px solid var(--ds-rule2); }
  .lb-contents summary { cursor: pointer; min-height: 44px; padding: 11px 4px; color: var(--ds-ink);
    font: 700 14px/1.5 var(--ds-sans); }
  .lb-contents-count { float: right; color: var(--ds-ink2); font-weight: 500; }
  .lb-toc { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 0 10px; }
  .lb-toc button { min-height: 36px; }
  .lb-passage { position: relative; margin: 30px 0 0; scroll-margin-top: 70px; }
  .lb-passage h3 { margin: 0; flex: 1; min-width: 0; font: 700 22px/1.25 var(--ds-news, 'PT Serif', Georgia, serif); }
  .lb-ph { display: flex; align-items: flex-start; gap: 10px; }
  /* звучащий отрывок — полоса цвета книги слева */
  .lb-passage.now::before { content: ''; position: absolute; left: -12px; top: 0; bottom: 0; width: 3px; border-radius: 2px; background: var(--b); animation: lb-fade .4s backwards; }
  @keyframes lb-fade { from { opacity: 0 } }
  .lb-pplay { flex: none; margin-top: 2px; display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px 0 10px; border-radius: 999px; cursor: pointer;
    border: 1.5px solid color-mix(in srgb, var(--b) 40%, transparent); background: none; color: color-mix(in srgb, var(--b) 75%, var(--ds-ink)); font: 700 12.5px var(--ds-sans); transition: background .15s, color .15s; }
  .lb-pplay:hover { background: color-mix(in srgb, var(--b) 10%, transparent); }
  .lb-pplay.on { background: var(--b); border-color: var(--b); color: #fff; }
  .ds-dark .lb-pplay:not(.on) { color: color-mix(in srgb, var(--b) 45%, #fff); }
  /* проигрыватель книги: круглая кнопка с кольцом прослушанного, перемотка, ±15 секунд, скорость */
  .lb-listen { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 12px 16px; max-width: 460px; margin: -4px auto 24px; padding: 16px 18px 12px; border-radius: 24px;
    background: linear-gradient(140deg, color-mix(in srgb, var(--b) 15%, var(--ds-card)), color-mix(in srgb, var(--b) 4%, var(--ds-card)));
    border: 1px solid color-mix(in srgb, var(--b) 28%, transparent); box-shadow: 0 18px 34px -26px color-mix(in srgb, var(--b) 85%, #000); }
  .lb-play { position: relative; width: 62px; height: 62px; margin: 6px; border: 0; border-radius: 50%; padding: 0; cursor: pointer; display: grid; place-items: center; color: #fff;
    background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--b) 70%, #fff), var(--b) 70%); box-shadow: 0 10px 20px -10px var(--b), inset 0 -2px 0 rgba(0,0,0,.15); transition: transform .15s cubic-bezier(.3, 1.5, .5, 1); }
  .lb-play:hover { transform: scale(1.05); } .lb-play:active { transform: scale(.94); }
  .lb-play svg.ring { position: absolute; inset: -7px; width: 76px; height: 76px; transform: rotate(-90deg); pointer-events: none; overflow: visible; }
  .lb-play .trk { fill: none; stroke: color-mix(in srgb, var(--b) 20%, transparent); stroke-width: 3; }
  .lb-play .val { fill: none; stroke: var(--b); stroke-width: 3; stroke-linecap: round; transition: stroke-dashoffset .35s linear; }
  .lb-listen.on .lb-play::after { content: ''; position: absolute; inset: 0; border-radius: 50%; animation: lb-pulse 1.8s ease-out infinite; }
  @keyframes lb-pulse { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--b) 45%, transparent); } to { box-shadow: 0 0 0 18px transparent; } }
  .lb-listen-t b { display: flex; align-items: center; gap: 8px; font: 700 17px/1.2 var(--ds-head); }
  .lb-listen-t span { display: block; margin-top: 3px; font: 500 13.5px/1.35 var(--ds-sans); color: var(--ds-ink2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lb-seek { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; font: 600 12px var(--ds-sans); color: var(--ds-ink2); }
  .lb-seek .ds-num { min-width: 38px; } .lb-seek .ds-num:last-child { text-align: right; }
  .lb-seek input { flex: 1; min-width: 0; height: 24px; margin: 0; -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer; }
  .lb-seek input::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: linear-gradient(var(--b), var(--b)) 0 0 / var(--v, 0%) 100% no-repeat, color-mix(in srgb, var(--b) 16%, var(--ds-rule2)); }
  .lb-seek input::-moz-range-track { height: 6px; border-radius: 3px; background: linear-gradient(var(--b), var(--b)) 0 0 / var(--v, 0%) 100% no-repeat, color-mix(in srgb, var(--b) 16%, var(--ds-rule2)); }
  .lb-seek input::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%; background: #fff; border: 4px solid var(--b); box-shadow: 0 1px 4px rgba(0,0,0,.3); }
  .lb-seek input::-moz-range-thumb { width: 10px; height: 10px; border-radius: 50%; background: #fff; border: 4px solid var(--b); }
  .lb-ctl { grid-column: 1 / -1; display: flex; justify-content: center; align-items: center; gap: 12px; }
  .lb-ctl button, .lb-rate { height: 38px; min-width: 56px; padding: 0 14px; border: 0; border-radius: 999px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    background: color-mix(in srgb, var(--b) 11%, transparent); color: var(--ds-ink); font: 700 13.5px var(--ds-sans); font-variant-numeric: tabular-nums; transition: background .15s; }
  .lb-ctl button:hover, .lb-rate:hover { background: color-mix(in srgb, var(--b) 20%, transparent); }
  .lb-ctl small { font: 800 12px var(--ds-sans); }
  .lb-vol { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 8px; }
  .lb-vol-btn { width: 36px; height: 36px; border: 0; border-radius: 50%; display: inline-grid; place-items: center; cursor: pointer; color: var(--ds-ink); background: color-mix(in srgb, var(--b) 11%, transparent); }
  .lb-vol input { width: min(220px, 60%); height: 22px; margin: 0; background: transparent; -webkit-appearance: none; appearance: none; cursor: pointer; }
  .lb-vol input::-webkit-slider-runnable-track { height: 5px; border-radius: 3px; background: linear-gradient(var(--b), var(--b)) 0 0 / var(--v, 100%) 100% no-repeat, color-mix(in srgb, var(--b) 16%, var(--ds-rule2)); }
  .lb-vol input::-moz-range-track { height: 5px; border-radius: 3px; background: linear-gradient(var(--b), var(--b)) 0 0 / var(--v, 100%) 100% no-repeat, color-mix(in srgb, var(--b) 16%, var(--ds-rule2)); }
  .lb-vol input::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%; background: #fff; border: 3px solid var(--b); box-shadow: 0 1px 3px rgba(0,0,0,.3); }
  .lb-vol input::-moz-range-thumb { width: 10px; height: 10px; border-radius: 50%; background: #fff; border: 3px solid var(--b); }
  .lb-vol-hint { font: 500 12.5px var(--ds-sans); color: var(--ds-ink3); }
  .lb-cap { grid-column: 1 / -1; text-align: center; font: 500 12px var(--ds-sans); color: var(--ds-ink3); }
  .lb-listen-t .lb-bars { color: var(--b); }
  .lb-passage .where { font: 600 12.5px var(--ds-sans); color: var(--ds-ink2); margin-top: 2px; letter-spacing: .02em; }
  .lb-passage p { font: 400 18px/1.7 var(--ds-news, 'PT Serif', Georgia, serif); margin: 14px 0 0; text-wrap: pretty; }
  .lb-passage p:first-of-type::first-letter { float: left; font: 700 54px/.9 var(--ds-news, 'PT Serif', Georgia, serif); padding: 6px 8px 0 0; color: var(--b); }
  .lb-think { margin-top: 16px; padding: 14px 16px 14px 48px; position: relative; border-radius: 14px; background: color-mix(in srgb, var(--b) 8%, var(--ds-card)); border: 1px solid color-mix(in srgb, var(--b) 25%, transparent); font: 400 15px/1.5 var(--ds-sans); }
  .lb-think b { display: block; font: 700 11px var(--ds-sans); letter-spacing: .12em; text-transform: uppercase; margin-bottom: 2px; }
  .lb-think svg { position: absolute; left: 16px; top: 15px; color: var(--ds-gold); }
  .lb-orn { text-align: center; color: var(--ds-ink3); letter-spacing: .6em; margin-top: 26px; }
  .lb-note { margin-top: 30px; font-size: 13px; color: var(--ds-ink3); line-height: 1.5; border-top: 1px dashed var(--ds-rule); padding-top: 12px; }
  /* размер текста читалки: пять ступеней (--lb-fs), помнит устройство (ems-book-font) */
  .lb-reader .lb-passage p { font-size: calc(18px * var(--lb-fs, 1)); }
  .lb-reader .lb-passage h3 { font-size: calc(22px * var(--lb-fs, 1)); }
  .lb-reader .lb-passage .where { font-size: calc(12.5px * var(--lb-fs, 1)); }
  .lb-reader .lb-think { font-size: calc(15px * var(--lb-fs, 1)); }
  .lb-reader .lb-passage p:first-of-type::first-letter { font-size: calc(54px * var(--lb-fs, 1)); }
  /* «Наверх»: прокрутили больше экрана — кнопка в правом нижнем углу; над мини-проигрывателем, если он внизу */
  .lb-up { position: fixed; z-index: 4; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
    border: 1px solid color-mix(in srgb, var(--b) 30%, var(--ds-rule2)); background: color-mix(in srgb, var(--ds-card) 94%, transparent); color: var(--ds-ink); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
    box-shadow: 0 10px 24px -12px rgba(0,0,0,.45); animation: lb-up-in .25s ease-out; transition: bottom .25s ease; }
  .lb-up.over { bottom: calc(96px + env(safe-area-inset-bottom, 0px)); }
  /* открыт ползунок громкости мини-проигрывателя — «Наверх» выше него */
  .lb-reader:has(.lb-mini-vol-pop) .lb-up.over { bottom: calc(156px + env(safe-area-inset-bottom, 0px)); }
  .lb-up:hover { background: color-mix(in srgb, var(--b) 12%, var(--ds-card)); }
  @keyframes lb-up-in { from { opacity: 0; transform: translateY(10px) scale(.9); } }
  @media (prefers-reduced-motion: reduce) { .lb-up { animation: none; transition: none; } }
  .lb-fs { flex: none; display: inline-flex; align-items: stretch; height: 36px; border-radius: 999px; border: 1px solid var(--ds-rule2); background: var(--ds-card); overflow: hidden; }
  .lb-fs button { width: 40px; border: 0; background: none; color: var(--ds-ink); cursor: pointer; display: grid; place-items: center; font-family: var(--ds-news, 'PT Serif', Georgia, serif); font-weight: 700; line-height: 1; }
  .lb-fs button:first-child { font-size: 13px; } .lb-fs button:last-child { font-size: 19px; }
  .lb-fs button + button { border-left: 1px solid var(--ds-rule2); }
  .lb-fs button:hover:not(:disabled) { background: color-mix(in srgb, var(--b) 10%, transparent); }
  .lb-fs button:disabled { color: var(--ds-ink3); cursor: default; }
  .lb-fs button:focus-visible { outline: 2px solid var(--b); outline-offset: -2px; }
  .lb-edition { max-width: 1280px; margin-inline: auto; display: grid; grid-template-columns: minmax(0, 1fr); }
  .lb-page { width: 100%; max-width: 760px; }
  .lb-titlepage { margin: 18px auto 26px; text-align: center; padding: 0 0 24px; border-bottom: 1px solid var(--ds-rule2); }
  .lb-titlepage h2 { margin: 8px 0; font: 600 clamp(25px, 4vw, 44px)/1.13 var(--ds-news, Georgia, serif); text-wrap: balance; }
  .lb-titlepage-art { display: none; }
  .lb-titlepage small { color: var(--ds-ink2); font: 700 13px var(--ds-sans); letter-spacing: .08em; }
  .lb-reader { background: radial-gradient(ellipse at 30% 0%, color-mix(in srgb, var(--b) 9%, transparent), transparent 48%), var(--ds-paper); }
  .lb-chapter-no { color: var(--ds-ink2); border: 1px solid var(--ds-rule2); border-radius: 6px; padding: 3px 7px; font: 700 13px var(--ds-mono); }
  .lb-chapter-meta { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; color: var(--ds-ink2); }
  .lb-chapter-meta span { font: 700 12px var(--ds-mono); }
  .lb-passage [data-book-paragraph] { scroll-margin-top: 78px; }
  .lb-reading-meter { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; font: 600 12px var(--ds-sans); }
  .lb-reading-meter progress { width: 100%; accent-color: var(--ds-ok); }
  .lb-book-art { width: min(150px, 42vw); margin: 14px auto 0; color: var(--ds-ink2); }
  .book-art { display: block; position: relative; width: 100%; aspect-ratio: var(--book-aspect);
    mix-blend-mode: multiply; mask-image: radial-gradient(ellipse at center, #000 54%, transparent 76%); }
  .book-art > span { position: absolute; inset: 0; background: var(--book-image) var(--book-position) / var(--book-scale) no-repeat; }
  .book-art-preview { opacity: .24; }
  @property --book-revealed { syntax: '<percentage>'; inherits: true; initial-value: 0%; }
  .book-art { transition: --book-revealed 1s cubic-bezier(.18,.7,.22,1); }
  .book-art-ink { mask-image: linear-gradient(105deg, #000 calc(var(--book-revealed) * 1.1 - 8%), transparent calc(var(--book-revealed) * 1.1)); }
  .ds-dark .book-art { filter: invert(1) saturate(.6); mix-blend-mode: screen; }
  @media (prefers-reduced-motion: reduce) { .book-art { transition: none; } }
  .lb-reading-rail { display: none; }
  .lb-mobile-progress { display: none; }
  @media (max-width: 999px) {
    .lb-mobile-progress { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; align-items: center; gap: 8px; flex-basis: 100%; }
    .lb-top:has(.lb-mobile-progress) { flex-wrap: wrap; }
    .lb-reading-meter, .lb-book-art { display: none; }
    .lb-page { padding-top: 18px; }
    .lb-titlepage { display: grid; grid-template-columns: minmax(64px, 24%) minmax(0, 1fr);
      align-items: center; gap: 14px; margin: 0 0 16px; padding: 0 0 16px; text-align: left; }
    .lb-titlepage-art { display: block; min-width: 0; align-self: stretch; margin: auto 0; }
    .lb-titlepage h2 { font-size: clamp(20px, 5.85vw, 36px); margin: 5px 0 4px; text-wrap: pretty; }
    .lb-listen { gap: 6px 12px; margin: 0 auto 13px; padding: 10px 12px; border-radius: 16px; box-shadow: none; }
    .lb-play { width: 44px; height: 44px; margin: 4px; }
    .lb-play svg.ring { width: 54px; height: 54px; inset: -5px; }
    .lb-listen-t b { font-size: 15px; }
    .lb-listen-t span { font-size: 12px; }
    .lb-ctl, .lb-vol { gap: 6px; }
    .lb-ctl button, .lb-rate, .lb-vol-btn { height: 34px; }
    .lb-ctl button, .lb-rate { min-width: 48px; padding: 0 10px; }
    .lb-contents + .lb-passage { margin-top: 18px; }
    .lb-mobile-progress .book-art { width: 42px; height: 34px; }
    .lb-mobile-progress strong { color: var(--ds-ink2); font: 700 12px var(--ds-mono); }
    .lb-mobile-progress progress { width: 100%; height: 6px; accent-color: var(--ds-ok); }
    .lb-passage, .lb-reader .lb-passage [data-book-paragraph] { scroll-margin-top: 109px; }
  }
  .lb-profile-stats { margin: 12px 0; }
  .lb-profile-stats dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .lb-profile-stats dl > div { padding: 10px; border-radius: 10px; background: var(--ds-paper); }
  .lb-profile-stats dt { color: var(--ds-ink2); font-size: 12px; }
  .lb-profile-stats dd { margin: 4px 0 0; font: 700 22px var(--ds-mono); }
  @media (min-width: 1000px) {
    .lb-edition { grid-template-columns: minmax(145px, 1fr) minmax(0, 760px) minmax(82px, .6fr); }
    .lb-book-art { position: sticky; top: 130px; align-self: start; width: 92%; margin-top: 120px; }
    .lb-reading-rail { position: sticky; top: 122px; align-self: start; display: grid; justify-items: center; gap: 7px; color: var(--ds-ink2); }
    .lb-reading-rail progress { writing-mode: vertical-lr; direction: rtl; width: 8px; height: clamp(70px, 21vh, 200px); accent-color: var(--ds-ok); }
    .lb-reading-rail button { width: 26px; min-height: 26px; border: 1px solid var(--ds-rule2); border-radius: 50%; background: var(--ds-card); color: var(--ds-ink2); cursor: pointer; }
    .lb-reading-rail button.done { border-color: var(--ds-ok); color: var(--ds-ok); }
    .lb-reading-rail button[aria-current] { outline: 2px solid var(--ds-ok); outline-offset: 2px; }
  }
  @media (prefers-reduced-motion: reduce) { .lb-stamp, .lb-xp, .lb-ribbon, .lb-tick, .lb-mini, .lb-bars i, .lb-listen.on .lb-play::after, .lb-passage.now::before { animation: none !important; } .lb-book { transition: none; } }
`;

/* ПРОИГРЫВАТЕЛЬ КНИГИ — один на всё приложение (src/learn/book-player.js): включили книгу — она звучит и
   после того, как читалку закрыли; внизу над вкладками — мини-проигрыватель (src/learn-bookdock.jsx).
   Запись по отрывкам или целиком — перемотка, скорость, ±15 секунд; записи нет или не загрузилась — читает
   голос браузера по частям. Где остановились и скорость — на этом устройстве. */
function ListenCard({ b, p, cardRef }) {
  const R = 35; const C = 2 * Math.PI * R;
  const nowTitle = p.now ? (b.passages.find((x) => x.id === p.now) || {}).title : null;
  const est = p.mode === 'speech' ? '≈ ' : '';
  const label = p.playing ? 'Пауза' : p.started || p.at > 0 ? 'Продолжить слушать' : 'Слушать книгу';
  return (
    <div className={`lb-listen${p.playing ? ' on' : ''}`} ref={cardRef} data-testid="book-listen" data-mode={p.mode} data-state={p.playing ? 'playing' : 'paused'}>
      <button type="button" className="lb-play" onClick={p.toggle} aria-label={label} data-testid="book-play">
        <svg className="ring" viewBox="0 0 76 76" aria-hidden="true">
          <circle cx="38" cy="38" r={R} className="trk" />
          <circle cx="38" cy="38" r={R} className="val" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - p.at) }} />
        </svg>
        {p.playing ? <Pause size={26} fill="currentColor" aria-hidden="true" /> : <Play size={26} fill="currentColor" style={{ marginLeft: 4 }} aria-hidden="true" />}
      </button>
      <div className="lb-listen-t">
        <b>{p.playing ? <><Bars />Сейчас звучит</> : p.started || p.at > 0 ? 'Вы остановились здесь' : 'Слушать книгу'}</b>
        <span data-testid="book-now">{nowTitle || `${b.passages.length} ${plural(b.passages.length, 'отрывок', 'отрывка', 'отрывков')} · ${est || '≈ '}${Math.max(1, Math.round(p.dur / 60))} мин`}</span>
      </div>
      <div className="lb-seek">
        <span className="ds-num">{clock(p.at * p.dur)}</span>
        <input type="range" min="0" max="1000" step="1" value={Math.round(p.at * 1000)} onChange={(e) => p.seek(Number(e.target.value) / 1000)}
          aria-label="Перемотка" aria-valuetext={`${clock(p.at * p.dur)} из ${clock(p.dur)}`} data-testid="book-seek" style={{ '--v': `${p.at * 100}%` }} />
        <span className="ds-num">{est}{clock(p.dur)}</span>
      </div>
      <div className="lb-ctl">
        <button type="button" onClick={() => p.skip(-15)} aria-label="Назад на 15 секунд" data-testid="book-back"><RotateCcw size={17} aria-hidden="true" /><small>15</small></button>
        <button type="button" className="lb-rate" onClick={p.nextRate} aria-label={`Скорость ${rateText(p.rate)} — сменить`} data-testid="book-speed">{rateText(p.rate)}</button>
        <button type="button" onClick={() => p.skip(15)} aria-label="Вперёд на 15 секунд" data-testid="book-fwd"><small>15</small><RotateCw size={17} aria-hidden="true" /></button>
      </div>
      <Volume p={p} />
      <div className="lb-cap" data-testid="book-voice-caption">{p.mode === 'speech' ? 'читает голос браузера — запись книги появится позже' : 'голос синтезирован'}</div>
    </div>
  );
}

/* Сколько книга была открыта (секунды, на этом устройстве; ems-book-time): «Отметить прочитанной» открывается
   через половину примерного времени чтения (readLockSeconds). Время идёт, только пока читалка открыта и экран
   виден; закрыли — накопленное не теряется. Возвращает, сколько секунд ещё ждать. */
const TIME_KEY = 'ems-book-time';
const readTimes = () => { try { const m = JSON.parse(localStorage.getItem(TIME_KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } };
function useReadClock(id, need, on) {
  const spent = useRef(Math.min(need, Math.max(0, Number(readTimes()[id]) || 0)));
  const [left, setLeft] = useState(need - spent.current);
  useEffect(() => {
    if (!on || spent.current >= need) return undefined;
    const save = () => { try { localStorage.setItem(TIME_KEY, JSON.stringify({ ...readTimes(), [id]: spent.current })); } catch { /* приватный режим — время только до закрытия */ } };
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      spent.current = Math.min(need, spent.current + 1);
      setLeft(need - spent.current);
      if (spent.current % 5 === 0 || spent.current >= need) save();
      if (spent.current >= need) clearInterval(t);
    }, 1000);
    return () => { clearInterval(t); save(); };
  }, [id, need, on]);
  return left;
}

/* громкость книги: ползунок с динамиком (касание динамика — без звука и обратно); на iPhone, где громкость
   страница не меняет, — подпись «кнопками телефона» (docs/mechanics.md, «Книжная полка») */
function Volume({ p }) {
  const last = useRef(p.volume > 0 ? p.volume : 1);
  if (p.volume > 0) last.current = p.volume;
  if (!canSetVolume()) return <div className="lb-vol lb-vol-hint" data-testid="book-volume-hint"><Volume2 size={16} aria-hidden="true" />Громкость — кнопками телефона</div>;
  const Icon = p.volume === 0 ? VolumeX : p.volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className="lb-vol">
      <button type="button" className="lb-vol-btn" aria-label={p.volume === 0 ? 'Включить звук' : 'Выключить звук'} data-testid="book-mute" onClick={() => p.setVolume(p.volume === 0 ? last.current : 0)}><Icon size={18} aria-hidden="true" /></button>
      <input type="range" min="0" max="100" step="1" value={Math.round(p.volume * 100)} onChange={(e) => p.setVolume(Number(e.target.value) / 100)}
        aria-label="Громкость" aria-valuetext={`${Math.round(p.volume * 100)}%`} data-testid="book-volume" style={{ '--v': `${p.volume * 100}%` }} />
    </div>
  );
}

/* размер текста читалки (docs/mechanics.md, «Профиль»): ступень на устройстве, одна для всех книг */
export const FONT_STEPS = [0.88, 1, 1.12, 1.25, 1.4];
const FONT_KEY = 'ems-book-font';
const savedFont = () => { try { const raw = localStorage.getItem(FONT_KEY); const v = Number(raw); return raw !== null && Number.isInteger(v) && v >= 0 && v < FONT_STEPS.length ? v : 1; } catch { return 1; } };
function useBookFont() {
  const [step, setStep] = useState(savedFont);
  const set = (k) => { const v = Math.max(0, Math.min(FONT_STEPS.length - 1, k)); setStep(v); try { localStorage.setItem(FONT_KEY, String(v)); } catch { /* приватный режим */ } };
  return [step, set];
}

/* РАЗГОВОР С АВТОРОМ — в конце книги (пункт владельца 29.11: «как сделать книги интереснее — добавить разговор с автором
   в конце»; вечер: «я просил в книге, а не в „Чтении“»). Нейросеть отвечает от имени автора книги (режим persona,
   api/_lib/ask-prompt.js): о книге, о её мыслях и о том, как он объяснил бы это сегодня; о том, чего при нём не было, —
   честно, что не застал. Помощник не подключён или нет аккаунта — блок есть, но объясняет, почему поговорить нельзя. */
const AskPanel = React.lazy(() => import('./learn-ask.jsx'));
const AUTHOR_YEARS = { 'Адам Смит': '1723–1790', 'Альфред Маршалл': '1842–1924', 'Бенджамин Франклин': '1706–1790', 'Давид Рикардо': '1772–1823',
  'Джон Мейнард Кейнс': '1883–1946', 'Дэвид Юм': '1711–1776', 'Жан-Батист Сэй': '1767–1832', 'Уильям Стэнли Джевонс': '1835–1882', 'Фредерик Бастиа': '1801–1850' };
const initialsOfName = (n) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).filter((ch) => /[А-ЯЁA-Z]/.test(ch)).slice(0, 2).join('');
export function bookAuthor(b) {
  const pid = readingAuthorId(b.author, PEOPLE);
  const person = PEOPLE.flatMap((g) => g.people).find((x) => x.id === pid);
  const ph = pid ? cachedPhoto({ id: pid }) : null;
  return { name: b.author, years: (person && person.years) || AUTHOR_YEARS[b.author] || '', photo: ph ? ph.file : null, initials: initialsOfName(b.author) };
}
// контекст для нейросети: книга и её мысли — заголовки отрывков, вопросы «подумайте» и начало каждого отрывка
export function bookTalkContext(b, a) {
  const gist = b.passages.map((p) => `«${p.title}»: ${String(p.text[0] || '').slice(0, 220)}${p.think ? ` (вопрос читателю: ${p.think})` : ''}`).join('\n');
  return { author: a.name, years: a.years, book: `«${b.title}»`, year: String(b.year), quote: gist.slice(0, 2400), context: `Читатель дочитал вашу книгу «${b.title}» (${b.year}) в приложении «Инфляция» — ${b.adaptation || 'отрывки в русском переводе, с сокращениями.'}` };
}
// «со Смитом», «с Кейнсом», «с Бастиа», «с Сэем»: фамилия в творительном падеже и предлог
export function talkWith(name) {
  const last = name.split(/\s+/).slice(-1)[0];
  const tv = /[аоиеуэюя]$/i.test(last) ? last : /й$/.test(last) ? `${last.slice(0, -1)}ем` : `${last}ом`;
  return `${/^[СсЗзШшЖжВв][^аеёиоуыэюяАЕЁИОУЫЭЮЯ]/.test(tv) ? 'со' : 'с'} ${tv}`;
}
const TALK_CHIPS_HINT = 'Спросите, что автор имел в виду, с кем спорил и как объяснил бы это сегодня.';
function BookTalk({ b, onBuy }) {
  const a = useMemo(() => bookAuthor(b), [b]);
  const [st, setSt] = useState(null); // { on, why }
  const [open, setOpen] = useState(false);
  const from = useRef(null);
  useEffect(() => { let live = true; askState().then((x) => { if (live) { setSt(x); if (x.on) preloadAsk(); } }); return () => { live = false; }; }, []);
  const why = !st ? '' : st.on ? '' : st.why === 'noauth' || !loadAccount() ? 'Поговорить с автором можно из аккаунта — войдите в профиль.'
    : st.why === 'off' ? 'Нейросеть сейчас не подключена — разговор с автором появится, когда её включат.' : 'Нет связи с нейросетью — попробуйте ещё раз.';
  return (
    <div className="lb-talk" data-testid="book-talk" data-on={st ? String(!!st.on) : undefined}>
      <div className="lb-talk-face" aria-hidden="true">{a.photo ? <img src={a.photo} alt="" loading="lazy" decoding="async" /> : <span>{a.initials}</span>}</div>
      <div className="lb-talk-t">
        <b>Поговорить с автором</b>
        <span>{a.name}{a.years ? ` · ${a.years}` : ''}. {TALK_CHIPS_HINT}</span>
        {why && <span className="lb-talk-why" data-testid="book-talk-why">{why}</span>}
      </div>
      {/* недоступен — кнопка не мёртвая: касание спрашивает сервер ещё раз и, если получилось, сразу открывает разговор */}
      <Button icon={MessageCircle} disabled={!st} data-testid="book-talk-open"
        onClick={(e) => {
          Audio.play('tick'); from.current = e.currentTarget;
          if (st && st.on) { setOpen(true); return; }
          askState({ fresh: true }).then((x) => { setSt(x); if (x.on) { preloadAsk(); setOpen(true); } });
        }}>
        {`Поговорить ${talkWith(a.name)}`}
      </Button>
      {open && (
        <React.Suspense fallback={null}>
          <AskPanel mode="persona" face={{ name: a.name, sub: a.years, photo: a.photo, initials: a.initials }} context={bookTalkContext(b, a)} threadKey={`book:${b.id}`}
            origin={from} onClose={() => setOpen(false)} onBuy={onBuy} />
        </React.Suspense>
      )}
    </div>
  );
}

function useReadingProgress(book, root, initialChapter) {
  const [info, setInfo] = useState(() => bookProgress(book));
  const initial = useRef(info.position);
  useEffect(() => subscribeBookProgress(() => setInfo(bookProgress(book))), [book]);
  useEffect(() => {
    const reader = root.current;
    if (!reader) return undefined;
    const paragraphs = [...reader.querySelectorAll('[data-book-paragraph]')];
    const top = reader.querySelector('.lb-top');
    const from = initial.current;
    const restore = window.requestAnimationFrame(() => {
      if (initialChapter) {
        [...reader.querySelectorAll('[data-passage]')].find((el) => el.dataset.passage === initialChapter)?.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else if (from) {
        const paragraph = paragraphs.find((el) => el.dataset.chapter === from.chapter && Number(el.dataset.bookParagraph) === from.index);
        if (paragraph) {
          paragraph.scrollIntoView({ block: 'start', behavior: 'instant' });
          if (Number.isFinite(from.offset)) {
            reader.scrollTop += paragraph.getBoundingClientRect().top - (top?.getBoundingClientRect().bottom || 0) - from.offset;
          }
        }
      }
    });
    let last = performance.now();
    let activity = last;
    let elapsed = 0;
    let total = 0;
    let position = null;
    let pace = readingPace();
    const activityPing = () => { activity = performance.now(); };
    let scrollTimer = 0;
    let lastPosition = null;
    function rememberPosition() {
      const topLine = top?.getBoundingClientRect().bottom || 0;
      const first = paragraphs.find((el) => el.getBoundingClientRect().bottom >= topLine + 8);
      if (!first || first.getBoundingClientRect().top >= reader.clientHeight) return;
      lastPosition = {
        chapter: first.dataset.chapter,
        index: Number(first.dataset.bookParagraph),
        offset: first.getBoundingClientRect().top - topLine,
      };
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => saveBookPosition(book.id, lastPosition), 250);
    }
    function flush(leaving = false) {
      if (position && (total >= 1000 || (leaving && elapsed >= 1800))) {
        const whole = Math.floor(total / 1000);
        saveBookVisit(book, position, whole, elapsed, pace, leaving === true);
        total -= whole * 1000;
        pace = readingPace();
      }
    }
    function sample() {
      const now = performance.now();
      const delta = Math.min(now - last, 1200);
      last = now;
      if (document.hidden || !document.hasFocus() || now - activity >= 90000) return;
      const boundary = top?.getBoundingClientRect().bottom || 0;
      const mid = boundary + (reader.clientHeight - boundary) * .24;
      const candidates = paragraphs.map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => Math.min(box.bottom, reader.clientHeight) - Math.max(box.top, boundary) >= Math.min(box.height * .55, 80));
      const best = candidates.find(({ box }) => box.top <= mid && box.bottom >= mid) || candidates[0];
      if (!best) { flush(true); position = null; elapsed = 0; total = 0; return; }
      const next = { chapter: best.el.dataset.chapter, index: Number(best.el.dataset.bookParagraph) };
      if (next.chapter !== position?.chapter || next.index !== position?.index) {
        flush(true);
        position = next;
        elapsed = 0;
        total = 0;
        return;
      }
      total += delta;
      elapsed += delta;
      if (total >= 3000) flush();
    }
    const events = ['scroll', 'pointerdown', 'keydown'];
    events.forEach((name) => reader.addEventListener(name, activityPing, { passive: true }));
    reader.addEventListener('scroll', rememberPosition, { passive: true });
    document.addEventListener('visibilitychange', flush);
    const timer = window.setInterval(sample, 850);
    return () => {
      window.cancelAnimationFrame(restore);
      window.clearInterval(timer);
      window.clearTimeout(scrollTimer);
      reader.removeEventListener('scroll', rememberPosition);
      if (lastPosition) saveBookPosition(book.id, lastPosition);
      events.forEach((name) => reader.removeEventListener(name, activityPing));
      document.removeEventListener('visibilitychange', flush);
      flush(true);
    };
  }, [book, root, initialChapter]);
  return info;
}

export function Reader({ id, onClose, readAt = 0, onRead = null, passage = null, onBuy = null }) {
  const b = BOOK_BY_ID[id];
  const [font, setFont] = useBookFont();
  const [fresh, setFresh] = useState(false);
  const wait = useReadClock(id, readLockSeconds(b), !readAt && !!onRead);
  const root = useRef(null);
  const readingInfo = useReadingProgress(b, root, passage);
  const percent = readAt ? 100 : Math.floor(readingInfo.progress * 100);
  const parts = useMemo(() => bookSpeech(b), [b]);
  const player = useBookPlayer(b, parts, speechSeconds(b));
  const card = useRef(null);
  const [cardSeen, setCardSeen] = useState(true);
  // «Наверх» — когда прокрутили больше экрана
  const [far, setFar] = useState(false);
  const onScroll = (e) => { const f = e.currentTarget.scrollTop > e.currentTarget.clientHeight; if (f !== far) setFar(f); };
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  /* читалка — слой поверх страницы: пока она открыта, страница под ней не прокручивается и не показывает свой ползунок —
     ползунок один, у книги (раньше на ПК их было два, пункт владельца 08.11) */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const els = [document.documentElement, document.body]; const was = els.map((el) => el.style.overflow);
    els.forEach((el) => { el.style.overflow = 'hidden'; });
    return () => { els.forEach((el, k) => { el.style.overflow = was[k]; }); };
  }, []);
  /* читалка открыта — мини-проигрыватель над вкладками прячется (у читалки свой); закрыли — книга звучит
     дальше, а над вкладками снова мини-проигрыватель */
  useEffect(() => { bookPlayer.setReader(id); return () => { if (getBookState().reader === id) bookPlayer.setReader(null); }; }, [id]);
  /* большая кнопка проигрывателя ушла под шапку читалки (видна не целиком) — внизу мини-проигрыватель: раньше ждали,
     пока с экрана уйдёт весь проигрыватель, и, прокрутив чуть-чуть, паузу было не нажать (пункт владельца 08.11) */
  useEffect(() => {
    const el = card.current && (card.current.querySelector('.lb-play') || card.current);
    if (!el || typeof IntersectionObserver !== 'function') return undefined;
    const top = root.current && root.current.querySelector('.lb-top');
    const io = new IntersectionObserver(([e]) => setCardSeen(e.intersectionRatio >= 0.98), { root: root.current, threshold: [0, 0.98, 1], rootMargin: `-${top ? top.offsetHeight : 0}px 0px 0px 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [player.mode]);
  const go = (pid) => { const el = root.current && root.current.querySelector(`[data-passage="${pid}"]`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  // отрывок на экране — последний, чей заголовок уже под шапкой (для жалобы)
  const onScreen = () => {
    const r = root.current; if (!r) return b.passages[0];
    const top = (r.querySelector('.lb-top') || r).getBoundingClientRect().bottom + 40;
    let cur = b.passages[0];
    r.querySelectorAll('[data-passage]').forEach((el) => { if (el.getBoundingClientRect().top <= top) cur = b.passages.find((x) => x.id === el.getAttribute('data-passage')) || cur; });
    return cur;
  };
  return (
    <div className="lb-reader" ref={root} style={{ '--b': b.color, '--lb-fs': FONT_STEPS[font] }} role="dialog" aria-label={`${b.author}. ${b.title}`} data-testid="book-reader" data-book={id} data-font={font} onScroll={onScroll}>
      <div className="lb-top">
        <IconButton label="Закрыть книгу" icon={X} data-testid="book-close" onClick={() => { Audio.play('paper'); onClose(); }} />
        <b>{b.author} · {b.short}</b>
        {/* «Ошибка?»: книга и отрывок на экране уходят в жалобу */}
        <ReportFlag withText text="Ошибка?" reasons={BOOK_REASONS} sub="Что не так в книге? Отрывок на экране и устройство приложатся сами." context={() => {
          const p = onScreen();
          return { screen: 'book', kind: 'book', lesson: b.id, unit: b.unitId, page: `${b.author}, «${b.title}», ${b.year}`, step: `${p.title} (${p.where})`, quote: (p.text || []).join(' ').slice(0, 500) };
        }} />
        {/* размер текста: меньше / крупнее */}
        <span className="lb-fs" role="group" aria-label={`Размер текста: ${Math.round(FONT_STEPS[font] * 100)}%`}>
          <button type="button" aria-label="Текст мельче" data-testid="book-font-down" disabled={font === 0} onClick={() => { Audio.play('tick'); setFont(font - 1); }}>A</button>
          <button type="button" aria-label="Текст крупнее" data-testid="book-font-up" disabled={font === FONT_STEPS.length - 1} onClick={() => { Audio.play('tick'); setFont(font + 1); }}>A</button>
        </span>
        <div className="lb-mobile-progress">
          <BookArt book={b} progress={percent / 100} />
          <progress max="100" value={percent} aria-label="Прогресс книги" />
          <strong>{percent}%</strong>
        </div>
      </div>
      <div className="lb-edition">
        <aside className="lb-book-art" aria-hidden="true"><BookArt book={b} progress={percent / 100} /></aside>
        <div className="lb-page">
        <div className="lb-titlepage">
          <div className="lb-titlepage-art" aria-hidden="true"><BookArt book={b} progress={percent / 100} /></div>
          <div><small>{b.author}</small><h2>{b.title}</h2><small>{b.year}</small></div>
        </div>
        <div className="lb-reading-meter" data-testid="book-progress">
          <span>Прочитано по оценке</span><progress max="100" value={percent} aria-label="Прогресс книги" /><strong>{percent}%</strong>
        </div>
        {player.mode && <ListenCard b={b} p={player} cardRef={card} />}
        {b.passages.length > 1 && (
          <details className="lb-contents" data-testid="book-contents">
            <summary>Оглавление <span className="lb-contents-count">{b.passages.length}</span></summary>
            <nav className="lb-toc" aria-label="Отрывки">
              {b.passages.map((p) => <button key={p.id} type="button" className="ds-chip" onClick={() => go(p.id)}>{p.title}</button>)}
            </nav>
          </details>
        )}
        {b.passages.map((p, i) => {
          const now = player.now === p.id && (player.playing || player.started);
          return (
          <section key={p.id} className={`lb-passage${now ? ' now' : ''}`} data-passage={p.id} data-testid="book-passage" data-now={now ? 'true' : undefined}>
            {i > 0 && <div className="lb-orn" aria-hidden="true">✦ ✦ ✦</div>}
            <div className="lb-ph">
              <span className="lb-chapter-no" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><h3>{p.title}</h3>
              {player.mode && (
                <button type="button" className={`lb-pplay${now && player.playing ? ' on' : ''}`} data-testid="book-passage-play" aria-label={now && player.playing ? `Пауза — «${p.title}»` : `Слушать с отрывка «${p.title}»`}
                  onClick={() => (now && player.playing ? player.pause() : player.playFrom(p.id))}>
                  {now && player.playing ? <><Bars />звучит</> : <><Play size={12} fill="currentColor" aria-hidden="true" />слушать</>}
                </button>
              )}
            </div>
            <div className="lb-chapter-meta"><div className="where">{p.where}</div>
              <span data-testid="book-chapter-progress" aria-label="Прогресс главы">{readAt ? 100 : Math.floor((readingInfo.chapters[p.id] || 0) * 100)}%</span>
            </div>
            {p.text.map((t, k) => <p key={k} data-chapter={p.id} data-book-paragraph={k}>{t}</p>)}
            <div className="lb-think"><Lightbulb size={20} aria-hidden="true" /><b>Подумайте</b>{p.think}</div>
          </section>
          );
        })}
        {/* в конце — разговор с автором книги и отметка «прочитано»: на полке у книги появится закладка */}
        <BookTalk b={b} onBuy={onBuy} />
        <div className="lb-end" data-testid="book-end">
          {readAt ? (
            <>
              <span className={`lb-stamp${fresh ? ' fresh' : ''}`} data-testid="book-read-stamp" role="status"><Check size={18} aria-hidden="true" />Прочитано<small>{fullDate(readAt)}</small></span>
              {fresh && <div className="lb-xp" data-testid="book-xp">+{XP.book} опыта</div>}
            </>
          ) : onRead ? (
            <>
              <Button icon={Check} data-testid="book-mark-read" disabled={wait > 0} onClick={() => { if (wait > 0) return; Audio.play('up'); setFresh(true); onRead(id); }}>Отметить прочитанной</Button>
              {wait > 0 && <div className="lb-wait" data-testid="book-read-wait" data-left={wait}>Откроется через {clock(wait)} — книгу нужно сначала прочитать</div>}
            </>
          ) : null}
        </div>
        <div className="lb-note">{b.adaptation || `Перевод — редакции «Инфляции», с сокращениями: пропуски отмечены «[…]». Текст ${b.year} года — в общественном достоянии.`}</div>
      </div>
        <nav className="lb-reading-rail" aria-label="Главы книги">
          <strong>{percent}%</strong>
          <progress max="100" value={percent} aria-label="Прогресс книги" />
          {b.passages.map((p, i) => (
            <button key={p.id} className={readAt || readingInfo.chapters[p.id] === 1 ? 'done' : ''} type="button"
              title={p.title} aria-label={p.title} aria-current={readingInfo.position?.chapter === p.id ? 'location' : undefined} onClick={() => go(p.id)}>{i + 1}</button>
          ))}
        </nav>
      </div>
      {player.started && !cardSeen && <MiniPlayer b={b} p={player} onGo={go} />}
      {far && (
        <button type="button" className={`lb-up${player.started && !cardSeen ? ' over' : ''}`} aria-label="Наверх, к обложке" data-testid="book-top"
          onClick={() => { Audio.play('paper'); const r = root.current; if (r) r.scrollTo({ top: 0, behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}>
          <ArrowUp size={22} aria-hidden="true" />
        </button>
      )}
      <style>{MINI_CSS + REPORT_CSS}</style>
    </div>
  );
}

const unlockHint = (b) => {
  const parts = [];
  if (READING_BY_UNIT[b.unitId]) parts.push('«Чтение»');
  if (PEOPLE_BY_UNIT[b.unitId]) parts.push('«Персоналии»');
  return `Откроется, когда пройдёте ${parts.join(' или ')} в юните «${placeOf(b.unitId).place}».`;
};

const TILT = [-1.4, 0.8, -0.5, 1.2, -0.9, 0.4];
// марка-портрет: встреченный — фото или медальон в рамке цвета группы, не встреченный — серый силуэт и «???»
function PersonStamp({ p, i = 0, big = false, onOpen }) {
  return (
    <button type="button" className={`lb-ps${big ? ' big' : ''}`} data-testid="gallery-person" data-person={p.id} data-met={String(p.met)}
      style={{ '--u': p.group.color, '--tilt': `${TILT[i % TILT.length]}deg` }}
      aria-label={p.met ? `${p.name}, ${p.years}` : `${p.name} — откроется в «Персоналиях» юнита`} onClick={() => { Audio.play(p.met ? 'paper' : 'tick'); onOpen(p); }}>
      <span className="lb-ps-st"><span className="lb-ps-perf"><span className="lb-ps-fr"><Portrait p={p} color={p.group.color} hidden={!p.met} /></span></span></span>
      <b>{p.met ? p.name : '???'}</b>
      {big && <small>{p.met ? p.years : '—'}</small>}
    </button>
  );
}

/* весь альбом поверх профиля: лист на каждый юнит, в листе — его люди; «назад» — в профиль */
function PeopleAlbum({ people, onOpen, onBack, under }) {
  const met = people.filter((p) => p.met).length;
  useEffect(() => {
    const el = document.querySelector('[data-testid="people-album"]'); if (el) el.scrollTop = 0;
    const onKey = (e) => { if (e.key === 'Escape' && !under) onBack(); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [onBack, under]);
  return (
    <div className={`nt-page${under ? ' nt-under' : ''}`} data-testid="people-album" role="dialog" aria-label="Галерея персоналий" inert={under}>
      <div className="nt-page-in">
        <TopBar back={<IconButton label="Назад, в профиль" icon={ArrowLeft} data-nav="back" data-testid="people-album-back" onClick={() => { Audio.play('paper'); onBack(); }} />} title="Галерея персоналий" />
        <div className="ds-sub" style={{ fontSize: 14.5 }}>Экономисты, предприниматели и политики из «Персоналий» юнитов. Лист на каждый юнит; знакомство вклеивает марку.</div>
        <div className="lb-alb-top">
          <span className="ds-num" style={{ font: '700 28px var(--ds-head)' }} data-testid="people-album-count">{met}</span>
          <span className="ds-sub">из {people.length} {plural(people.length, 'марки', 'марок', 'марок')}</span>
        </div>
        <div className="lb-gal-track" aria-hidden="true"><i style={{ width: `${Math.round((met / Math.max(1, people.length)) * 100)}%` }} /></div>
        {PEOPLE.map((g, gi) => {
          const list = people.filter((p) => p.group.id === g.id);
          if (!list.length) return null;
          const unit = UNIT_BY_ID[g.unitId];
          return (
            <section key={g.id} className="lb-alb-sheet" style={{ '--u': g.color, '--i': gi }} data-testid="people-album-sheet" data-group={g.id}>
              <div className="lb-alb-h"><i aria-hidden="true" /><div><b>{g.title}</b>{unit && <small>Юнит «{unit.title}»</small>}</div>
                <span data-testid="people-album-sheet-count">{list.filter((p) => p.met).length} из {list.length}</span></div>
              <div className="lb-alb-grid">{list.map((p, i) => <PersonStamp key={p.id} p={p} i={i + gi} big onOpen={onOpen} />)}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default function Library({ learn, update = null }) {
  const books = shelfBooks(learn);
  const [, recordProgress] = useState(0);
  useEffect(() => subscribeBookProgress(() => recordProgress((v) => v + 1)), []);
  const readingRows = books.map((book) => ({ book, ...bookProgress(book) }));
  const readingSeconds = readingRows.reduce((sum, entry) => sum + entry.seconds, 0);
  const chaptersRead = readingRows.reduce((sum, entry) => sum + (entry.book.read ? entry.book.passages.length : entry.completed), 0);
  const resume = readingRows.filter((entry) => entry.book.open && !entry.book.read && entry.position).sort((a,b) => b.updatedAt - a.updatedAt)[0];
  // знакомые — первыми
  const people = galleryOf(learn).sort((a, b) => Number(b.met) - Number(a.met));
  const [reading, setReading] = useState(null);
  const [locked, setLocked] = useState(null);
  const [person, setPerson] = useState(null);
  const [lockedPerson, setLockedPerson] = useState(null);
  const [album, setAlbum] = useState(false);
  const openPerson = (p) => (p.met ? setPerson(p) : setLockedPerson(p));
  const [fresh, setFresh] = useState(null);
  const open = books.filter((b) => b.open).length;
  const done = books.filter((b) => b.read).length;
  const markRead = update ? (id) => { setFresh(id); update((s) => markBook(s, id)); } : null;
  const met = people.filter((p) => p.met).length;
  return (
    <>
      <style>{PEOPLE_CSS + CSS + MINI_CSS}</style>
      <Card className="lb-profile-stats" data-testid="profile-reading-stats">
        <h2 className="ds-h3">Ваше чтение</h2>
        <dl>
          <div><dt>Книг прочитано</dt><dd>{done}</dd></div>
          <div><dt>Глав пройдено</dt><dd>{chaptersRead}</dd></div>
          <div><dt>Минут за книгами</dt><dd>{Math.floor(readingSeconds / 60)}</dd></div>
        </dl>
        {resume && <Button variant="secondary" icon={BookOpen} onClick={() => setReading(resume.book.id)}>Продолжить · {resume.book.short}</Button>}
      </Card>
      <Card style={{ margin: '12px 0' }} data-testid="prof-shelf">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <div className="ds-h3" style={{ flex: 1 }}>Книжная полка</div>
          <span className="ds-num ds-faint" style={{ fontSize: 13 }} data-testid="shelf-count">{open} из {books.length}{done ? <> · <span data-testid="shelf-read">прочитано {done}</span></> : null}</span>
        </div>
        <div className="ds-sub" style={{ fontSize: 13.5, marginTop: 2 }}>Целые отрывки из книг, которые изменили экономику, — больше, чем цитата в уроке. Книги можно и слушать.</div>
        <div className="lb-shelf" role="list">
          {books.map((b) => {
            const h = 112 + (wordsIn(b) % 5) * 8; const w = 36 + Math.min(6, b.passages.length - 1) * 4;
            return (
              /* наведение ловит неподвижное гнездо, а приподнимается книга в нём: раньше приподнималась сама кнопка — курсор у
                 нижнего края оказывался под ней, книга опускалась, снова попадала под курсор и дёргалась (пункт владельца 16.11) */
              <div key={b.id} role="listitem" className="lb-slot" data-testid="shelf-slot" style={{ '--h': `${h}px`, '--w': `${w}px` }}>
              <button type="button" className={`lb-book${b.open ? '' : ' locked'}${b.open && b.read ? ' read' : ''}${fresh === b.id ? ' fresh' : ''}`} style={{ '--b': b.color, '--h': `${h}px`, '--w': `${w}px` }}
                data-testid="shelf-book" data-book={b.id} data-open={String(b.open)} data-read={String(b.read)} aria-label={`${b.author}, «${b.short}», ${b.year}${b.open ? (b.read ? ' — прочитана' : '') : ' — закрыта'}`}
                onClick={() => { Audio.play(b.open ? 'paper' : 'tick'); if (b.open) setReading(b.id); else setLocked(b); }}>
                <span>{b.short}</span>{!b.open && <Lock size={13} aria-hidden="true" />}
                {b.open && b.read && <><i className="lb-ribbon" aria-hidden="true" /><i className="lb-tick" aria-hidden="true"><Check size={13} strokeWidth={3} /></i></>}
              </button>
              </div>
            );
          })}
        </div>
        <div className="lb-plank" aria-hidden="true" />
        <div className="lb-gal-head" style={{ marginTop: 6 }}>
          <div className="ds-h3">Галерея персоналий</div>
          <span className="ds-num ds-faint" style={{ fontSize: 13 }} data-testid="gallery-count">{met} из {people.length}</span>
          <button type="button" className="lb-all" data-testid="gallery-all" onClick={() => { Audio.play('paper'); setAlbum(true); }}>Все<ChevronRight size={17} aria-hidden="true" /></button>
        </div>
        <div className="lb-gal-track" aria-hidden="true"><i style={{ width: `${Math.round((met / Math.max(1, people.length)) * 100)}%` }} /></div>
        <div className="lb-gal" data-testid="prof-gallery" role="group" aria-label="Галерея знакомств">
          {people.slice(0, 4).map((p, i) => <PersonStamp key={p.id} p={p} i={i} onOpen={openPerson} />)}
          {people.length > 4 && (
            <button type="button" className="lb-gal-more" data-testid="gallery-more" aria-label={`Ещё ${people.length - 4}: открыть альбом`} onClick={() => { Audio.play('paper'); setAlbum(true); }}>
              <b>+{people.length - 4}</b><ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </Card>
      {album && <PeopleAlbum people={people} onOpen={openPerson} onBack={() => setAlbum(false)} under={!!person || !!lockedPerson} />}
      {lockedPerson && (
        <Sheet label={lockedPerson.group.title} onClose={() => setLockedPerson(null)} testid="gallery-locked">
          <div style={{ textAlign: 'center', '--u': lockedPerson.group.color }}>
            <div className="lb-ps big" style={{ cursor: 'default', margin: '0 auto' }} data-met="false"><span className="lb-ps-st"><span className="lb-ps-perf"><span className="lb-ps-fr"><Portrait p={lockedPerson} color={lockedPerson.group.color} hidden /></span></span></span></div>
            <div className="ds-h3" style={{ marginTop: 10 }}>Пустая ячейка альбома</div>
            <div className="ds-sub" style={{ fontSize: 15, marginTop: 6 }}>Марка вклеится, когда пройдёте «{lockedPerson.group.title}» — «Персоналии» юнита{UNIT_BY_ID[lockedPerson.group.unitId] ? ` «${UNIT_BY_ID[lockedPerson.group.unitId].title}»` : ''}.</div>
            <Button wide style={{ marginTop: 14 }} onClick={() => setLockedPerson(null)}>Понятно</Button>
          </div>
        </Sheet>
      )}
      {reading && <Reader id={reading} onClose={() => setReading(null)} readAt={bookReadAt(learn, reading)} onRead={markRead} onBuy={update ? () => buyAskPack({ learn, update }) : null} />}
      {locked && (
        <Sheet label={locked.short} onClose={() => setLocked(null)} testid="shelf-locked">
          <div style={{ textAlign: 'center' }}>
            <BookOpen size={30} color={locked.color} aria-hidden="true" />
            <div className="ds-h3" style={{ marginTop: 6 }}>{locked.author}, «{locked.title}»</div>
            <div className="ds-sub" style={{ fontSize: 15, marginTop: 6 }}>{unlockHint(locked)}</div>
            <Button wide style={{ marginTop: 14 }} onClick={() => setLocked(null)}>Понятно</Button>
          </div>
        </Sheet>
      )}
      {person && (
        <Sheet label={person.name} onClose={() => setPerson(null)} testid="gallery-card">
          <div style={{ '--pp': person.group.color, '--pp-ink': `color-mix(in srgb, ${person.group.color} 82%, #000)` }}>
            <div className="pp-hero" style={{ animation: 'none' }}>
              <div><div className="pp-frame"><Portrait p={person} color={person.group.color} zoom /></div><PhotoCredit p={person} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="pp-name" style={{ fontSize: 26 }}>{person.name}</div>
                <div className="pp-role"><span>{person.years}</span><span>{person.role}</span></div>
                <div className="pp-lead" style={{ fontSize: 15.5 }}>{person.lead}</div>
              </div>
            </div>
            <div className="pp-idea" style={{ fontSize: 16 }}><Lightbulb size={22} aria-hidden="true" />{person.idea}</div>
          </div>
        </Sheet>
      )}
    </>
  );
}

/* книга поверх любой вкладки — из мини-проигрывателя над вкладками: та же читалка, отметка о прочтении — в прогресс */
export function BookOverlay({ id, passage = null, learn, update = null, onClose }) {
  if (!BOOK_BY_ID[id]) return null;
  return (
    <>
      <style>{CSS + MINI_CSS}</style>
      <Reader id={id} passage={passage} onClose={onClose} readAt={bookReadAt(learn, id)} onRead={update ? (bid) => update((s) => markBook(s, bid)) : null} onBuy={update ? () => buyAskPack({ learn, update }) : null} />
    </>
  );
}
