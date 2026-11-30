/* «СООБЩИТЬ ОБ ОШИБКЕ»: флажок на упражнении (и после ответа), на шаге урока, в учебнике
   и на итогах. Причина, комментарий по желанию — и контекст сам: упражнение и урок, числа
   варианта, ответ ученика и правильный ответ, версия сборки, экран, устройство. Хранится
   на сервере (api/reports.js); без входа отправить нельзя. После отправки — «Спасибо!
   Посмотрим» и урок дальше с того же места.
   ReportsView — список сообщений для владельцев (OWNER_LOGINS): новые / разобранные и
   «скопировать всё» — чтобы отдать их на исправление одним куском. */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flag, ArrowLeft, Check, CheckCheck, Copy, RotateCcw, X, Trash2, ShieldAlert } from 'lucide-react';
import { Audio } from './MacroSimulator.jsx';
import { Button, IconButton, Card, Sheet, TopBar, Heading, DsRoot } from './ds.jsx';
import { dsThemeId } from './ds-tokens.js';
import { loadAccount } from './account.jsx';
import { askOn, preloadAsk } from './ask-on.js';
import { VoiceButton, LiveText, appendSpoken } from './voice-input.jsx';
import { Mascot } from './mascot.jsx';
// разговор с Инфлей о выделенном фрагменте учебника и книги (пункт владельца 29.11, п. 11: «нейросеть нужна и в учебник»)
const AskPanel = React.lazy(() => import('./learn-ask.jsx'));
import { sendReport, listReports, setReportStatus, setReportsStatus, purgeDoneReports, markAllReportsDone, deleteReport, accountRequireRename } from './lib/client.js';
import { isRude, RUDE_MESSAGE } from './lib/moderation.js';

export const REASONS = [
  ['answer', 'Ошибка в ответе'], ['accept', 'Мой ответ должен быть засчитан'], ['typo', 'Опечатка или ошибка в тексте'],
  ['unclear', 'Непонятно объяснено'], ['visual', 'Что-то выглядит не так'], ['broken', 'Не работает'],
];
// в учебнике — про теорию: ответа ученика там нет, а ошибиться может пример, формула или график
export const THEORY_REASONS = [
  ['theory', 'Ошибка в теории или примере'], ['formula', 'Ошибка в формуле или на графике'], ['typo', 'Опечатка или ошибка в тексте'],
  ['unclear', 'Непонятно объяснено'], ['visual', 'Что-то выглядит не так'], ['broken', 'Не работает'],
];
// разборы (график по шагам, чтение): ошибиться может объяснение или график, а не ответ ученика
// «Мир»: ошибиться может экономика, текст события или экран — ответа ученика там нет
export const WORLD_REASONS = [
  ['broken', 'Не работает'], ['visual', 'Что-то выглядит не так'], ['theory', 'Экономика ведёт себя странно'],
  ['unclear', 'Непонятно объяснено'], ['typo', 'Опечатка или ошибка в тексте'],
];
export const EXPLAIN_REASONS = [
  ['formula', 'Ошибка в формуле или на графике'], ['theory', 'Ошибка в теории или примере'], ['typo', 'Опечатка или ошибка в тексте'],
  ['unclear', 'Непонятно объяснено'], ['visual', 'Что-то выглядит не так'], ['broken', 'Не работает'],
];
// книга полки: ошибиться может текст перевода, а не ответ — и проигрыватель может не звучать
export const BOOK_REASONS = [
  ['typo', 'Опечатка или ошибка в тексте'], ['unclear', 'Непонятно написано'], ['visual', 'Что-то выглядит не так'], ['broken', 'Не работает или не звучит'],
];
// «filter» — «Это ошибка фильтра» с экрана регистрации: в списке есть, в выборе причины — нет
const REASON_BY_ID = { ...Object.fromEntries(REASONS), ...Object.fromEntries(THEORY_REASONS), filter: 'Фильтр не пропустил имя', crash: 'Сбой экрана' };
// eslint-disable-next-line no-undef
export const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';

// текст из дерева разметки: все text и math по порядку
export function flatText(x) {
  if (x == null) return '';
  if (typeof x === 'string' || typeof x === 'number') return String(x);
  if (Array.isArray(x)) return x.map(flatText).filter(Boolean).join(' ');
  if (typeof x === 'object') {
    // текст, формула, термин со словарной подсказкой — всё, у чего есть строка v
    if (typeof x.v === 'string') return x.v;
    // ссылка и термин: подпись, а без неё — цель («[[term:tea]]» → tea), иначе в жалобе дыра
    if (x.t === 'link') return x.label || x.target || '';
    return Object.entries(x).filter(([k]) => k !== 'id' && k !== 'type' && k !== 't').map(([, v]) => (typeof v === 'object' ? flatText(v) : '')).filter(Boolean).join(' ');
  }
  return '';
}
const short = (v, n = 480) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s == null ? '' : s.replace(/\s+/g, ' ').trim().slice(0, n); };
const device = () => {
  try { return navigator.userAgent.slice(0, 200); } catch { return ''; }
};
const viewport = () => { try { return `${window.innerWidth}×${window.innerHeight}`; } catch { return ''; } };

// контекст упражнения: что именно видел ученик и что ответил
export function exerciseContext(inst, { lesson = null, resp = null, correct = '', mode = 'lesson' } = {}) {
  if (!inst) return {};
  const numbers = inst.market ? short(inst.market) : inst.variant ? short({ answer: inst.answer, tol: inst.tol, unit: inst.unit }) : '';
  return {
    screen: 'exercise', mode, kind: inst.kind, exercise: inst.id, lesson: inst.lesson || (lesson && lesson.id) || '', unit: inst.unitId || (lesson && lesson.unitId) || '',
    variant: inst.variant || '', prompt: short(flatText(inst.prompt), 1500), numbers, answer: resp == null ? '' : short(resp), correct: short(correct),
  };
}

export function ReportSheet({ context, onClose, reasons = REASONS, sub = null }) {
  const [reason, setReason] = useState(null);
  const [comment, setComment] = useState('');
  const [live, setLive] = useState(''); const [listening, setListening] = useState(false); const [got, setGot] = useState(0);
  const [state, setState] = useState({ busy: false, done: false, error: '' });
  const account = loadAccount();
  const send = async () => {
    setState({ busy: true, done: false, error: '' });
    try {
      await sendReport(account.token, reason, comment, { ...context, build: BUILD, device: device(), viewport: viewport() });
      Audio.play('paper'); setState({ busy: false, done: true, error: '' });
    } catch (e) { setState({ busy: false, done: false, error: e.message }); }
  };
  return (
    <Sheet label="Сообщить об ошибке" onClose={onClose} testid="report-sheet">
      {state.done ? (
        <div style={{ textAlign: 'center' }} data-testid="report-thanks">
          <Heading level={2} title="Спасибо! Посмотрим" sub="Сообщение ушло вместе с упражнением и вашим ответом. Продолжаем с того же места." />
          <Button wide style={{ marginTop: 14 }} onClick={onClose} autoFocus>Продолжить</Button>
        </div>
      ) : !account ? (
        <div style={{ textAlign: 'center' }}>
          <Heading level={2} title="Нужен вход" sub="Сообщить об ошибке можно из профиля — так мы сможем ответить." />
          <Button wide style={{ marginTop: 14 }} onClick={onClose}>Понятно</Button>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <Heading level={2} title="Сообщить об ошибке" sub={sub || (reasons === THEORY_REASONS ? 'Что не так в теории? Страница учебника и устройство приложатся сами.' : 'Что не так? Упражнение, ваш ответ и устройство приложатся сами.')} />
            <IconButton label="Закрыть" icon={X} onClick={onClose} size={22} />
          </div>
          {context.quote
            ? <blockquote className="rp-quote" data-testid="report-quote"><span className="ds-eyebrow">Выделенный текст</span>«{context.quote}»</blockquote>
            : reasons === THEORY_REASONS && <p className="ds-sub" style={{ fontSize: 14, margin: '8px 0 0' }}>Можно выделить фразу в учебнике — она приложится к сообщению.</p>}
          <div role="radiogroup" aria-label="Причина" style={{ display: 'grid', gap: 6, margin: '12px 0' }}>
            {reasons.map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={reason === id} className="ds-opt rp-reason" style={{ margin: 0 }} data-reason={id}
                onClick={() => { Audio.play('tick'); setReason(id); }}>
                <span className="rp-radio" aria-hidden="true" /><span>{label}</span>
              </button>
            ))}
          </div>
          <style>{VOICE_FIELD_CSS}</style>
          <label className="ds-label">Комментарий — необязательно
            <span style={{ position: 'relative', display: 'block' }}>
              <textarea className={`ds-field rp-comment${listening ? ' rp-on' : ''}${got ? ` rp-got${got % 2}` : ''}`} data-testid="report-comment" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Например: в ответе 25, а должно быть 20" style={{ resize: 'vertical', minHeight: 72, width: '100%', paddingRight: 50 }} />
              {/* сказать голосом (пункт владельца 29.11, п. 10; src/voice-input.jsx) */}
              <span style={{ position: 'absolute', right: 8, bottom: 8 }}><VoiceButton testid="report-voice" onLive={setLive} onListen={setListening}
                onText={(t) => { setComment((c) => appendSpoken(c, t).slice(0, 1000)); setGot((g) => g + 1); }} /></span>
            </span>
            {/* слышно сейчас — под полем, слово за словом; фраза готова — она в поле (src/voice-input.jsx, LiveText) */}
            {listening && <span className="rp-live"><LiveText text={live} testid="report-live" /></span>}
          </label>
          {isRude(comment) && <div role="alert" data-testid="report-rude" style={{ color: 'var(--ds-bad)', fontSize: 14, margin: '6px 0' }}>{RUDE_MESSAGE}</div>}
          {state.error && <div role="alert" style={{ color: 'var(--ds-bad)', fontSize: 14, margin: '6px 0' }}>{state.error}</div>}
          <Button wide disabled={!reason || state.busy || isRude(comment)} onClick={send} data-testid="report-send" style={{ marginTop: 8 }}>{state.busy ? 'Отправляем…' : 'Отправить'}</Button>
        </>
      )}
    </Sheet>
  );
}

/* Флажок. context — функция: контекст собирается в момент нажатия (ответ уже введён). */
export function ReportFlag({ context, label = 'Сообщить об ошибке', style, withText = false, text = null, reasons = REASONS, sub = null, testid = 'report-flag' }) {
  const [open, setOpen] = useState(null);
  const btn = useRef(null);
  /* шторка — в корень экрана дизайн-системы (там её цвета и шрифты): внутри анимированной
     карточки position: fixed отсчитывался бы от неё, а не от экрана */
  const root = btn.current && btn.current.closest('.ds');
  return (
    <>
      <button type="button" ref={btn} className="ln-flag" aria-label={label} title={label} data-testid={testid} style={style}
        onClick={(e) => { e.stopPropagation(); Audio.play('tick'); setOpen(context()); }}>
        <Flag size={16} aria-hidden="true" />{withText && <span className="ln-flag-text">{text || label}</span>}
      </button>
      {/* вне корня дизайн-системы (числовая плоскость во весь экран живёт прямо в body) шторка — в своём корне с той же темой:
          раньше там она выходила без цветов и шрифтов урока — «почему тут другая менюшка сообщить об ошибке» (жалоба 21.11) */}
      {open && createPortal(root
        ? <div className="ln-report-root"><ReportSheet context={open} reasons={reasons} sub={sub} onClose={() => setOpen(null)} /></div>
        : <DsRoot theme={dsThemeId()} className="ln-report-root" data-testid="report-root-own"><ReportSheet context={open} reasons={reasons} sub={sub} onClose={() => setOpen(null)} /></DsRoot>, root || document.body)}
    </>
  );
}
/* Цитата из учебника: пока в тексте страницы что-то выделено, внизу экрана — кнопка
   «Сообщить об ошибке» с этим текстом. Выделение запоминаем по selectionchange: нажатие на
   кнопку (особенно пальцем) может его сбросить раньше, чем сработает onClick. */
/* только выделенное самим учеником в тексте страницы: оба конца выделения — в тексте учебника (scope) и не на кнопке,
   ссылке, поле или в оглавлении — их браузер выделяет сам от двойного нажатия и долгого касания (жалоба владельца 08.11:
   «показывается текст, что я не выделял») */
const NOT_PROSE = 'button, a, input, textarea, select, label, [role="button"], [role="radio"], [role="switch"], [role="tab"], .ds-chip, .ds-opt, nav, .tb-toc-row, .tb-secnav-list, .tb-secnav-head, .tb-chip, .tb-pick, .tb-tool';
const proseNode = (node, scope) => {
  const el = node && (node.nodeType === 1 ? node : node.parentElement);
  return !!el && !!el.closest(scope) && !el.closest(NOT_PROSE);
};
const selectedIn = (scope) => {
  try {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return '';
    const text = sel.toString().replace(/\s+/g, ' ').trim();
    if (text.length < 2) return '';
    return proseNode(sel.anchorNode, scope) && proseNode(sel.focusNode, scope) ? text.slice(0, 500) : '';
  } catch { return ''; }
};
const clearSelection = () => { try { window.getSelection().removeAllRanges(); } catch { /* нет выделения */ } };
export function useSelectedText(scope) {
  const [text, setText] = useState('');
  useEffect(() => {
    const on = () => setText(selectedIn(scope));
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, [scope]);
  return text;
}
// абзац вокруг выделения — чтобы Инфля видела, о чём фрагмент (до 2000 знаков)
const paragraphOf = (scope) => {
  try {
    const sel = window.getSelection(); if (!sel || !sel.rangeCount) return '';
    const n = sel.getRangeAt(0).commonAncestorContainer; const el = n.nodeType === 1 ? n : n.parentElement;
    const block = el && el.closest(`p, li, blockquote, td, .tb-idea, .tb-box, section, ${scope}`);
    return block ? block.textContent.replace(/\s+/g, ' ').trim().slice(0, 2000) : '';
  } catch { return ''; }
};
export function QuoteReport({ context, scope = '.ln-textbook', askContext = null }) {
  const quote = useSelectedText(scope);
  const [open, setOpen] = useState(null);
  const [ask, setAsk] = useState(null);
  const [aiOn, setAiOn] = useState(false);
  const host = useRef(null);
  const askBtn = useRef(null);
  const root = host.current && host.current.closest('.ds');
  // «Спросить Инфлю» о выделенном — только с аккаунтом и когда помощник подключён
  useEffect(() => { if (!loadAccount()) return undefined; let live = true; askOn().then((v) => { if (live) { setAiOn(v); if (v) preloadAsk(); } }); return () => { live = false; }; }, []);
  const openAsk = () => {
    Audio.play('tick');
    const base = askContext ? askContext() : {};
    const para = paragraphOf(scope);
    setAsk({ ...base, text: para && para.includes(quote) && para.length > quote.length ? `«${quote}»\n\nАбзац целиком: ${para}` : quote, key: `book:${base.chapter || ''}:${quote.slice(0, 60)}` });
  };
  return (
    <span ref={host} style={{ display: 'contents' }}>
      {quote && !open && createPortal(
        <div className="rp-quote-bar">
          {aiOn && !ask && (
            <button type="button" ref={askBtn} className="ds-btn rp-ask-btn" data-testid="quote-ask-btn" onPointerDown={(e) => e.preventDefault()} onClick={openAsk}>
              <span className="rp-ask-coin" aria-hidden="true"><Mascot mood="hello" size={20} still react={false} /></span>Спросить Инфлю
            </button>
          )}
          <button type="button" className="ds-btn" data-testid="report-quote-btn"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => { Audio.play('tick'); setOpen({ ...context(), quote }); }}>
            <Flag size={16} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} />{aiOn ? 'Ошибка?' : 'Сообщить об ошибке в выделенном'}
          </button>
        </div>, root || document.body)}
      {ask && createPortal(
        <React.Suspense fallback={null}>
          <AskPanel mode="book" context={ask} threadKey={ask.key} origin={askBtn} onClose={() => { clearSelection(); setAsk(null); }} />
        </React.Suspense>, root || document.body)}
      {/* закрыли или отправили — выделение снято: старая цитата к следующей жалобе не прилипает */}
      {open && createPortal(<div className="ln-report-root"><ReportSheet context={open} reasons={THEORY_REASONS} onClose={() => { clearSelection(); setOpen(null); }} /></div>, root || document.body)}
    </span>
  );
}
/* голос в комментарии (пункт владельца 30.11, п. 11: «не нравится, как выглядит набор текста голосом — сделай редизайн»):
   пока слушаем, поле — с мягким красным свечением, под ним бледно и слово за словом то, что слышно; готовая фраза ложится в
   поле, и оно на миг подсвечивается — видно, куда ушёл текст */
const VOICE_FIELD_CSS = `
  .rp-comment { transition: box-shadow .25s, border-color .25s; padding-right: 52px; }
  .rp-comment.rp-on { border-color: color-mix(in srgb, #D2503C 60%, var(--ds-rule2)); box-shadow: 0 0 0 4px color-mix(in srgb, #D2503C 14%, transparent); }
  .rp-comment.rp-got0, .rp-comment.rp-got1 { animation: rp-got0 .7s ease-out; }
  .rp-comment.rp-got1 { animation-name: rp-got1; }
  @keyframes rp-got0 { 0% { background-color: color-mix(in srgb, var(--ds-ok) 16%, var(--ds-card)); } }
  @keyframes rp-got1 { 0% { background-color: color-mix(in srgb, var(--ds-ok) 16%, var(--ds-card)); } }
  .rp-live { display: block; margin: 8px 2px 0; padding: 8px 12px; border-radius: 12px; font: 400 15px/1.4 var(--ds-sans); color: var(--ds-ink);
    background: color-mix(in srgb, #D2503C 7%, transparent); animation: rp-live-in .25s ease-out; --vi-live: var(--ds-ink); }
  @keyframes rp-live-in { from { opacity: 0; transform: translateY(-4px); } }
  @media (prefers-reduced-motion: reduce) { .rp-comment.rp-got0, .rp-comment.rp-got1, .rp-live { animation: none; } }
`;
export const REPORT_CSS = `
  /* цель касания — 44×44 (docs/mechanics.md, «Доступность»): флажок маленький, а площадка под палец — нет; отрицательное
     поле оставляет под значок в строке прежние 16 px, чтобы строка с флажком не выросла и не сдвинулась */
  .ln-flag { background: none; border: none; padding: 0; margin: -14px; min-width: 44px; min-height: 44px; display: inline-grid; place-items: center; box-sizing: border-box; color: var(--ds-ink3); cursor: pointer; border-radius: 50%; line-height: 0; }
  /* наведение — мягкий кружок под самим флажком, а не большая заливка на всю зону касания (жалоба mx1etiye) */
  .ln-flag { position: relative; outline: none; transition: color .15s; }
  .ln-flag::before { content: ''; position: absolute; left: 50%; top: 50%; width: 32px; height: 32px; margin: -16px 0 0 -16px; border-radius: 50%; pointer-events: none;
    background: color-mix(in srgb, var(--ds-bad) 10%, transparent); opacity: 0; transform: scale(.7); transition: opacity .15s, transform .15s; }
  .ln-flag:hover, .ln-flag:focus-visible { color: var(--ds-bad); }
  .ln-flag:hover::before, .ln-flag:focus-visible::before { opacity: 1; transform: none; }
  .ln-flag:focus-visible::before { box-shadow: 0 0 0 2px var(--ds-sel-rule, var(--u)); }
  .ln-flag:has(.ln-flag-text)::before { inset: 0; width: auto; height: auto; margin: 0; border-radius: 999px; }
  .ln-flag:has(.ln-flag-text) { display: inline-flex; align-items: center; gap: 5px; border-radius: 999px; padding: 6px 10px; margin: 0; line-height: 1; }
  .ln-flag-text { font: 600 12.5px/1 var(--ds-sans); }
  .ln-report-root { text-transform: none; letter-spacing: normal; font: 400 16px/1.45 var(--ds-sans); color: var(--ds-ink); text-align: left; }
  /* причина — круглая радиокнопка слева, как в обычной форме: видно и выбранную, и остальные */
  .ds-opt.rp-reason { display: flex; align-items: center; gap: 12px; }
  .rp-radio { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--ds-ink3); background: var(--ds-card); flex: none; display: grid; place-items: center; box-sizing: border-box; }
  .rp-reason[aria-checked="true"] .rp-radio { border-color: var(--u); }
  .rp-reason[aria-checked="true"] .rp-radio::after { content: ''; width: 10px; height: 10px; border-radius: 50%; background: var(--u); }
  .rp-quote { margin: 10px 0 0; padding: 8px 12px; border-left: 3px solid var(--u); background: var(--ds-card2); font: italic 15px/1.45 var(--ds-head); color: var(--ds-ink); max-height: 120px; overflow: auto; }
  .rp-quote .ds-eyebrow { display: block; font-style: normal; margin-bottom: 2px; }
  .rp-quote-bar { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(84px + env(safe-area-inset-bottom)); z-index: 60; background: none; width: max-content; max-width: calc(100% - 32px); }
  .rp-quote-bar .ds-btn { box-shadow: 0 6px 18px rgba(0,0,0,.25); white-space: normal; }
  .rp-quote-bar { display: flex; gap: 8px; justify-content: center; }
  /* «Спросить Инфлю» о выделенном — тёмная, как сама карточка разговора */
  .rp-quote-bar .rp-ask-btn { display: inline-flex; align-items: center; gap: 8px; background: #1C1814; color: #F5ECDD; border-color: #3A3128; }
  .rp-ask-coin { display: inline-grid; place-items: center; width: 22px; height: 24px; }
  .rp-item { border-top: 1px dotted var(--ds-rule2); padding: 10px 0; }
  .rp-item:first-of-type { border-top: none; }
  .rp-ids { width: 100%; box-sizing: border-box; font: 13.5px/1.45 var(--ds-mono); color: var(--ds-ink); background: var(--ds-paper); border: 1.5px solid var(--ds-rule2); border-radius: 4px; padding: 8px 10px; resize: vertical; }
  .rp-ctx { font: 12.5px/1.45 var(--ds-mono); color: var(--ds-ink2); white-space: pre-wrap; word-break: break-word; margin-top: 6px; }
`;

// одно сообщение текстом — для «скопировать всё»
const fmtDate = (t) => new Date(t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const CTX_LABEL = { screen: 'экран', mode: 'режим', kind: 'вид', lesson: 'урок', unit: 'юнит', exercise: 'упражнение', variant: 'вариант', step: 'шаг', page: 'страница',
  quote: 'цитата', prompt: 'условие', numbers: 'числа', answer: 'ответ ученика', correct: 'правильный ответ', build: 'сборка', device: 'устройство', viewport: 'экран, px' };
export function reportText(r) {
  const lines = [`[${r.status === 'done' ? 'разобрано' : 'новое'}] ${fmtDate(r.at)} · ${r.name || r.login} (${r.login}) · ${REASON_BY_ID[r.reason] || r.reason}`];
  if (r.comment) lines.push(`комментарий: ${r.comment}`);
  Object.entries(CTX_LABEL).forEach(([k, label]) => { if (r.context && r.context[k]) lines.push(`${label}: ${r.context[k]}`); });
  lines.push(`id: ${r.id}`);
  return lines.join('\n');
}

export function ReportsView({ onBack }) {
  const account = loadAccount();
  const [status, setStatus] = useState('new');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const load = () => { setErr(''); listReports(account && account.token, status).then(setData).catch((e) => setErr(e.message)); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [status]);
  const mark = async (r, s) => { Audio.play('tick'); try { await setReportStatus(account.token, r.id, s); load(); } catch (e) { setErr(e.message); } };
  const remove = async (r) => { Audio.play('tick'); try { await deleteReport(account.token, r.id); load(); } catch (e) { setErr(e.message); } };
  /* «Потребовать сменить ник»: у ученика 7 дней, потом блок (api/account.js, require-rename).
     Грубые ники фильтр ловит сам — кнопка для тех, что он пропустил. */
  const [renamed, setRenamed] = useState({});
  const requireRename = async (r) => {
    Audio.play('tick');
    try {
      const out = await accountRequireRename(account.token, r.login);
      setRenamed((m) => ({ ...m, [r.login]: out.renameBy }));
    } catch (e) { setErr(e.message); }
  };
  // разбор пачкой: вставить id исправленных — они уходят в «Разобранные»; разобранные — удалить разом
  const [ids, setIds] = useState('');
  const [batchMsg, setBatchMsg] = useState('');
  const [purgeAsk, setPurgeAsk] = useState(false);
  const markMany = async () => {
    Audio.play('tick'); setBatchMsg('');
    try {
      const r = await setReportsStatus(account.token, ids, 'done');
      setBatchMsg(`Отмечено разобранными: ${r.changed}${r.missing.length ? ` · не нашлись: ${r.missing.join(', ')}` : ''}${r.ambiguous && r.ambiguous.length ? ` · вставьте id целиком: ${r.ambiguous.join(', ')}` : ''}`);
      setIds(''); load();
    } catch (e) { setErr(e.message); }
  };
  // все новые — в разобранные одним нажатием (с подтверждением): то, что пришло после загрузки списка, не трогаем
  const [allAsk, setAllAsk] = useState(false);
  const markAll = async () => {
    Audio.play('tick'); setAllAsk(false); setBatchMsg('');
    const upto = data && data.reports.length ? Math.max(...data.reports.map((r) => r.at)) : Date.now();
    try { const r = await markAllReportsDone(account.token, upto); setBatchMsg(`Отмечено разобранными: ${r.changed}`); load(); } catch (e) { setErr(e.message); }
  };
  const purge = async () => {
    Audio.play('tick'); setPurgeAsk(false);
    try { const r = await purgeDoneReports(account.token); setBatchMsg(`Удалено разобранных: ${r.deleted}`); load(); } catch (e) { setErr(e.message); }
  };
  const copyAll = async () => {
    const text = (data ? data.reports : []).map(reportText).join('\n\n———\n\n');
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setErr('Не удалось скопировать — браузер не дал доступа к буферу'); }
  };
  return (
    <div className="rw-page" data-testid="reports" role="dialog" aria-label="Сообщения об ошибках">
      <div className="rw-page-in">
        <TopBar back={<IconButton label="Назад" icon={ArrowLeft} data-nav="back" onClick={onBack} />} title="Сообщения об ошибках" />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0' }} role="group" aria-label="Фильтр">
          {[['new', 'Новые'], ['done', 'Разобранные']].map(([id, label]) => (
            <button key={id} type="button" className="ds-chip" aria-pressed={status === id} onClick={() => setStatus(id)} data-filter={id}>
              {label}{data && data.counts ? ` · ${data.counts[id]}` : ''}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <Button small variant="secondary" icon={Copy} disabled={!data || !data.reports.length} onClick={copyAll} data-testid="reports-copy">{copied ? 'Скопировано' : 'Скопировать всё'}</Button>
        </div>
        {err && <div role="alert" style={{ color: 'var(--ds-bad)', fontSize: 14 }}>{err}</div>}
        <Card style={{ marginBottom: 12 }} data-testid="reports-batch">
          <label htmlFor="rp-ids" style={{ display: 'block', fontWeight: 700, fontSize: 14.5, marginBottom: 6 }}>Исправлено — отметить пачкой</label>
          <textarea id="rp-ids" className="rp-ids" rows={2} value={ids} onChange={(e) => setIds(e.target.value)} placeholder="id через пробел или с новой строки: munzqbpt muotbjnx …" data-testid="reports-ids" />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
            <Button small variant="secondary" icon={Check} disabled={!ids.trim()} onClick={markMany} data-testid="reports-mark-many">Отметить разобранными</Button>
            {status === 'new' && data && data.counts && data.counts.new > 0 && (allAsk
              ? <>
                  <span style={{ fontSize: 14 }}>Отметить разобранными все новые ({data.counts.new})?</span>
                  <Button small variant="primary" icon={CheckCheck} onClick={markAll} data-testid="reports-all-yes">Да, все</Button>
                  <Button small variant="ghost" onClick={() => setAllAsk(false)}>Отмена</Button>
                </>
              : <Button small variant="ghost" icon={CheckCheck} onClick={() => setAllAsk(true)} data-testid="reports-all">Отметить всё разобранным · {data.counts.new}</Button>)}
            {status === 'done' && data && data.counts && data.counts.done > 0 && (purgeAsk
              ? <>
                  <span style={{ fontSize: 14 }}>Удалить все разобранные ({data.counts.done})? Вернуть не выйдет.</span>
                  <Button small variant="bad" icon={Trash2} onClick={purge} data-testid="reports-purge-yes">Да, удалить</Button>
                  <Button small variant="ghost" onClick={() => setPurgeAsk(false)}>Отмена</Button>
                </>
              : <Button small variant="ghost" icon={Trash2} onClick={() => setPurgeAsk(true)} data-testid="reports-purge">Удалить все разобранные · {data.counts.done}</Button>)}
          </div>
          {batchMsg && <div role="status" style={{ fontSize: 13.5, marginTop: 6, color: 'var(--ds-ink2)' }} data-testid="reports-batch-msg">{batchMsg}</div>}
        </Card>
        <Card>
          {!data ? <div className="ds-sub">Загружаем…</div> : !data.reports.length ? <div className="ds-sub" data-testid="reports-empty">{status === 'new' ? 'Новых сообщений нет.' : 'Разобранных пока нет.'}</div>
            : data.reports.map((r) => (
              <div key={r.id} className="rp-item" data-testid="report-item" data-status={r.status}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <b>{REASON_BY_ID[r.reason] || r.reason}</b>
                  <span className="ds-faint" style={{ fontSize: 12.5 }}>{fmtDate(r.at)} · {r.name || r.login}</span>
                  {r.rude && <span className="ds-chip" style={{ color: 'var(--ds-bad)', borderColor: 'var(--ds-bad)', fontSize: 12, padding: '1px 8px' }} data-testid="report-rude-mark">грубость</span>}
                </div>
                {r.comment && <div style={{ fontSize: 14.5, marginTop: 4 }}>{r.comment}</div>}
                <div className="rp-ctx">{Object.entries(CTX_LABEL).filter(([k]) => r.context && r.context[k] && k !== 'device').map(([k, label]) => `${label}: ${r.context[k]}`).join('\n')}</div>
                <div style={{ marginTop: 6 }}>
                  {r.status === 'done'
                    ? <Button small variant="ghost" icon={RotateCcw} onClick={() => mark(r, 'new')}>Вернуть в новые</Button>
                    : <Button small variant="secondary" icon={Check} onClick={() => mark(r, 'done')} data-testid="report-done">Разобрано</Button>}
                  <Button small variant="ghost" icon={Trash2} onClick={() => remove(r)} data-testid="report-delete" style={{ marginLeft: 6 }}>Удалить</Button>
                  {r.login && r.login !== '—' && r.reason !== 'filter' && (renamed[r.login]
                    ? <span className="ds-faint" style={{ fontSize: 12.5, marginLeft: 8 }} data-testid="report-renamed">Ник «{r.name}» — сменить до {new Date(renamed[r.login]).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })}</span>
                    : <Button small variant="ghost" icon={ShieldAlert} onClick={() => requireRename(r)} data-testid="report-rename" style={{ marginLeft: 6 }}>Потребовать сменить ник</Button>)}
                </div>
              </div>
            ))}
        </Card>
      </div>
    </div>
  );
}
