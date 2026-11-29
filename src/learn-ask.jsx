/* «СПРОСИТЬ ИНФЛЮ» — разговор с помощником в уроке (пункт владельца 29.11: «в уроке в любой момент спросить у нейросети;
   если спросил до ответа — меньше наград, если после — нормально; и чтобы это очень хорошо было интегрировано»).

   Отвечает Инфля — та же монетка, что в шапке урока. На телефоне разговор — шторка снизу, на ПК — панель справа: урок остаётся
   виден и с ним можно работать. Пока модель думает, Инфля покачивается с задумчивым лицом, а под репликами подпрыгивают три
   монетки; ответ появляется по словам. Под полем — готовые вопросы: до ответа — про условие и первый шаг, после — про ошибку
   и «а если бы…».

   До ответа помощник ответ не называет (сервер, api/_lib/ask-prompt.js), а урок засчитывает задание «с подсказкой» — о
   этом строка над разговором; урок помечает подсказку на первом отправленном вопросе (onAsked). После ответа — свободно.

   Разговор о задании хранится, пока открыто приложение (ключ — карточка урока): закрыли и открыли — реплики на месте.
   Сервер: api/ask.js. Отдельный ленивый файл: до первого «Спросить» не грузится. */
import React, { useEffect, useRef, useState } from 'react';
import { X, SendHorizontal, Lightbulb, RotateCcw } from 'lucide-react';
import { Mascot } from './mascot.jsx';
import { loadAccount } from './account.jsx';
import { Audio } from './MacroSimulator.jsx';
import { useReducedMotion } from './ds-art.jsx';

const THREADS = new Map();
const MAX_Q = 500;
export const ASK_CHIPS = {
  before: ['Не понимаю условие', 'С чего начать?', 'Объясни термин из задания', 'Пример из жизни'],
  after: ['Почему так?', 'Объясни проще', 'Пример из жизни', 'А если бы условие было другим?'],
};
const wrong = (ok) => (ok === false ? 'Почему мой ответ не подошёл?' : 'Почему так?');

const CSS = `
  .ak { position: fixed; inset: 0; z-index: 340; pointer-events: none; }
  .ak-back { position: absolute; inset: 0; background: rgba(20, 14, 6, .32); pointer-events: auto; animation: ak-fade .25s ease; }
  .ak-card { position: absolute; left: 0; right: 0; bottom: 0; max-height: min(78vh, 640px); display: flex; flex-direction: column; pointer-events: auto;
    background: var(--ds-card); color: var(--ds-ink); border: 1px solid var(--ds-rule2); border-bottom: 0; border-radius: 24px 24px 0 0;
    box-shadow: 0 -18px 50px -24px var(--ds-shade, rgba(0,0,0,.45)); animation: ak-up .34s cubic-bezier(.2, .9, .25, 1); padding-bottom: env(safe-area-inset-bottom); }
  .ak-grab { width: 42px; height: 5px; border-radius: 3px; background: var(--ds-rule2); margin: 8px auto 0; flex: none; }
  @keyframes ak-up { from { transform: translateY(100%); } }
  @keyframes ak-side { from { transform: translateX(24px); opacity: 0; } }
  @keyframes ak-fade { from { opacity: 0; } }
  @media (min-width: 1024px) {
    .ak-back { display: none; }
    .ak-card { left: auto; right: 18px; top: 18px; bottom: 18px; width: 384px; max-height: none; border-radius: 22px; border-bottom: 1px solid var(--ds-rule2);
      box-shadow: 0 24px 60px -28px var(--ds-shade, rgba(0,0,0,.45)); animation: ak-side .3s cubic-bezier(.2, .9, .25, 1); }
    .ak-grab { display: none; }
  }
  .ak-head { display: flex; align-items: center; gap: 12px; padding: 12px 14px 10px 16px; flex: none; }
  .ak-head b { display: block; font: 800 17px/1.2 var(--ds-head, var(--ds-sans)); }
  .ak-head span { display: block; font: 13.5px/1.35 var(--ds-sans); color: var(--ds-ink2); }
  .ak-head > div { flex: 1; min-width: 0; }
  .ak-x { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--ds-card2); color: var(--ds-ink2); display: grid; place-items: center; cursor: pointer; flex: none; }
  .ak-x:focus-visible { outline: 3px solid var(--ds-sel-rule, var(--u)); outline-offset: 2px; }
  .ak-ava { position: relative; width: 48px; height: 52px; display: grid; place-items: center; flex: none; }
  .ak-ava::after { content: ''; position: absolute; inset: 4px 2px 6px; border-radius: 50%; box-shadow: 0 0 0 0 color-mix(in srgb, var(--u) 35%, transparent); }
  .ak-ava.thinking > :first-child { animation: ak-wobble 1.1s ease-in-out infinite; }
  .ak-ava.thinking::after { animation: ak-ring 1.4s ease-out infinite; }
  @keyframes ak-wobble { 0%, 100% { transform: rotate(-7deg) translateY(0); } 50% { transform: rotate(7deg) translateY(-3px); } }
  @keyframes ak-ring { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--u) 38%, transparent); } to { box-shadow: 0 0 0 14px transparent; } }
  .ak-note { display: flex; gap: 8px; align-items: flex-start; margin: 0 14px 6px; padding: 9px 12px; border-radius: 14px; flex: none;
    background: color-mix(in srgb, var(--ds-gold, #C9A227) 14%, var(--ds-card)); color: var(--ds-ink); font: 13.5px/1.4 var(--ds-sans); }
  .ak-note svg { flex: none; margin-top: 1px; color: var(--ds-gold, #9C7218); }
  .ak-log { flex: 1; min-height: 120px; overflow-y: auto; overscroll-behavior: contain; padding: 8px 14px 6px; display: flex; flex-direction: column; gap: 10px; }
  .ak-empty { margin: auto 0; text-align: center; color: var(--ds-ink2); font: 14.5px/1.45 var(--ds-sans); padding: 10px 18px; }
  .ak-empty small { display: block; margin-top: 8px; font: 12.5px/1.4 var(--ds-sans); color: var(--ds-ink3, var(--ds-ink2)); }
  .ak-row { display: flex; gap: 8px; align-items: flex-end; animation: ak-pop .28s cubic-bezier(.3, 1.4, .5, 1); }
  @keyframes ak-pop { from { transform: translateY(6px) scale(.97); opacity: 0; } }
  .ak-row.me { justify-content: flex-end; }
  .ak-bub { max-width: 84%; padding: 9px 13px 10px; border-radius: 18px; font: 15.5px/1.48 var(--ds-sans); white-space: pre-wrap; overflow-wrap: anywhere; }
  .ak-row.me .ak-bub { background: color-mix(in srgb, var(--u) 16%, var(--ds-card)); border-bottom-right-radius: 6px; }
  .ak-row.infla .ak-bub { background: var(--ds-card2); border: 1px solid color-mix(in srgb, var(--ds-gold, #C9A227) 30%, var(--ds-rule2)); border-bottom-left-radius: 6px; }
  .ak-mini { width: 26px; height: 28px; flex: none; display: grid; place-items: center; }
  .ak-turn { align-self: center; font: 700 11.5px/1.3 var(--ds-sans); letter-spacing: .1em; text-transform: uppercase; color: var(--ds-ink3, var(--ds-ink2)); padding: 4px 10px; }
  .ak-dots { display: inline-flex; gap: 5px; padding: 12px 14px; border-radius: 18px; border-bottom-left-radius: 6px; background: var(--ds-card2); }
  .ak-dots i { width: 11px; height: 11px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #FFF0B8, #D9A93A 60%, #9A7413); box-shadow: inset 0 0 0 1px #9A7413;
    animation: ak-coin 1s ease-in-out infinite; }
  .ak-dots i:nth-child(2) { animation-delay: .15s; } .ak-dots i:nth-child(3) { animation-delay: .3s; }
  @keyframes ak-coin { 0%, 60%, 100% { transform: translateY(0) scaleX(1); } 30% { transform: translateY(-6px) scaleX(.55); } }
  .ak-err { align-self: stretch; display: flex; gap: 10px; align-items: center; padding: 10px 12px; border-radius: 14px; background: var(--ds-bad-bg, rgba(200,60,40,.1)); color: var(--ds-ink); font: 14px/1.4 var(--ds-sans); }
  .ak-err button { margin-left: auto; flex: none; border: 0; background: none; color: var(--u-ink, var(--ds-ink)); font: 700 14px var(--ds-sans); cursor: pointer; display: inline-flex; gap: 4px; align-items: center; }
  .ak-chips { display: flex; gap: 6px; overflow-x: auto; padding: 4px 14px 6px; flex: none; scrollbar-width: none; }
  .ak-chips::-webkit-scrollbar { display: none; }
  .ak-chip { flex: none; border: 1px solid var(--ds-rule2); background: var(--ds-card); color: var(--ds-ink); border-radius: 999px; padding: 7px 12px; font: 600 13.5px var(--ds-sans); cursor: pointer;
    transition: background-color .15s, border-color .15s, transform .1s; }
  .ak-chip:hover:not(:disabled) { border-color: var(--u); background: color-mix(in srgb, var(--u) 8%, var(--ds-card)); }
  .ak-chip:active:not(:disabled) { transform: scale(.97); }
  .ak-chip:disabled { opacity: .5; cursor: default; }
  .ak-form { display: flex; gap: 8px; align-items: flex-end; padding: 6px 14px 12px; flex: none; }
  .ak-form textarea { flex: 1; min-width: 0; resize: none; max-height: 110px; min-height: 44px; box-sizing: border-box; padding: 11px 14px; border-radius: 22px; border: 1px solid var(--ds-rule2);
    background: var(--ds-card2); color: var(--ds-ink); font: 15.5px/1.4 var(--ds-sans); outline: none; }
  .ak-form textarea:focus { border-color: var(--u); box-shadow: 0 0 0 3px color-mix(in srgb, var(--u) 18%, transparent); }
  .ak-send { width: 44px; height: 44px; border-radius: 50%; border: 0; flex: none; display: grid; place-items: center; cursor: pointer; color: #fff; background: var(--u);
    box-shadow: 0 2px 0 color-mix(in srgb, var(--u) 60%, #000); transition: transform .08s, opacity .15s; }
  .ak-send:active:not(:disabled) { transform: translateY(2px); box-shadow: none; }
  .ak-send:disabled { opacity: .4; cursor: default; }
  .ak-left { text-align: center; font: 12.5px var(--ds-sans); color: var(--ds-ink3, var(--ds-ink2)); padding: 0 14px 10px; flex: none; }
  @media (prefers-reduced-motion: reduce) { .ak-back, .ak-card, .ak-row, .ak-dots i, .ak-ava.thinking > :first-child, .ak-ava.thinking::after { animation: none !important; } }
`;

// ответ Инфли — по словам: так видно, что она «говорит», а не вываливает абзац разом
function useReveal(text, on) {
  const reduced = useReducedMotion();
  const words = text ? text.split(/(\s+)/) : [];
  const [n, setN] = useState(on && !reduced ? 0 : words.length);
  useEffect(() => {
    if (!on || reduced) { setN(words.length); return undefined; }
    setN(0);
    const t0 = performance.now(); let id;
    // слово за ~45 мс, но весь ответ — не дольше 1,8 с (в words слова идут через пробелы: шаг — на пару)
    const per = Math.min(22, 1800 / Math.max(1, words.length));
    const step = (t) => { const k = Math.min(words.length, Math.floor((t - t0) / per)); setN(k); if (k < words.length) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, on, reduced]);
  return words.slice(0, n).join('');
}
function Bubble({ m, fresh }) {
  const shown = useReveal(m.text, fresh);
  if (m.role === 'turn') return <div className="ak-turn" data-testid="ask-turn">{m.text}</div>;
  return (
    <div className={`ak-row ${m.role === 'user' ? 'me' : 'infla'}`} data-testid="ask-msg" data-role={m.role}>
      {m.role !== 'user' && <span className="ak-mini" aria-hidden="true"><Mascot mood="hello" size={24} still react={false} /></span>}
      <div className="ak-bub">{m.role === 'user' ? m.text : shown}</div>
    </div>
  );
}

async function postAsk(body) {
  const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) });
  let data = {}; try { data = await r.json(); } catch { /* пустой ответ */ }
  return { status: r.status, data };
}

/* context — задание (вид, условие, варианты, верный ответ, разбор, ответ ученика), mode — before|after,
   threadKey — карточка урока, onAsked(mode) — вопрос отправлен (до ответа урок отмечает подсказку) */
export default function AskPanel({ context, mode, threadKey, onAsked, onClose }) {
  const [msgs, setMsgs] = useState(() => THREADS.get(threadKey) || []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [left, setLeft] = useState(null);
  const [fresh, setFresh] = useState(-1);
  const log = useRef(null);
  const input = useRef(null);
  const lastMode = useRef(mode);
  const pending = useRef(null);
  const save = (next) => { THREADS.set(threadKey, next); setMsgs(next); };
  // ответили, пока разговор открыт, — строка-разделитель: дальше разбор без штрафа
  useEffect(() => {
    if (lastMode.current !== mode && mode === 'after' && msgs.length) save([...msgs, { role: 'turn', text: 'Ответ дан — теперь разберём' }]);
    lastMode.current = mode;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  useEffect(() => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs, busy, error]);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose]);

  const send = async (q, base = msgs) => {
    const question = String(q || '').trim().slice(0, MAX_Q);
    if (!question || busy) return;
    const account = loadAccount();
    if (!account || !account.token) { setError({ text: 'Спросить Инфлю можно из аккаунта — войдите в профиль.' }); return; }
    Audio.play('tick');
    const history = base.filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role, text: m.text }));
    const next = [...base, { role: 'user', text: question }];
    save(next); setText(''); setBusy(true); setError(null);
    if (onAsked) onAsked(mode);
    pending.current = question;
    try {
      const r = await postAsk({ token: account.token, mode, question, context, history });
      if (r.status === 200 && r.data && r.data.answer) {
        const done = [...next, { role: 'assistant', text: r.data.answer }];
        save(done); setFresh(done.length - 1); setLeft(r.data.left ?? null);
        Audio.play('paper');
      } else {
        setError({ text: (r.data && r.data.error) || 'Не получилось — попробуйте ещё раз', off: !!(r.data && r.data.off), retry: r.status >= 500 && !(r.data && r.data.off) });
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
  const chips = mode === 'after' ? [wrong(context && context.ok), ...ASK_CHIPS.after.slice(1)] : ASK_CHIPS.before;
  return (
    <div className="ak" data-testid="ask-panel" data-mode={mode}>
      <style>{CSS}</style>
      <div className="ak-back" onClick={onClose} aria-hidden="true" />
      <section className="ak-card" role="dialog" aria-label="Спросить Инфлю">
        <div className="ak-grab" aria-hidden="true" />
        <header className="ak-head">
          <span className={`ak-ava${busy ? ' thinking' : ''}`} aria-hidden="true"><Mascot mood={busy ? 'think' : error ? 'cheer' : 'hello'} size={44} still={!busy} react={false} /></span>
          <div>
            <b>Инфля</b>
            <span>{busy ? 'Думает…' : mode === 'before' ? 'Подскажу, но ответ не назову' : 'Разберём ваш ответ'}</span>
          </div>
          <button type="button" className="ak-x" aria-label="Закрыть разговор" data-testid="ask-close" onClick={onClose}><X size={20} /></button>
        </header>
        {mode === 'before' && (
          <div className="ak-note" data-testid="ask-hint-note"><Lightbulb size={16} aria-hidden="true" />До ответа это подсказка: задание засчитается «с подсказкой» и вернётся в повторение. После ответа спрашивайте сколько угодно.</div>
        )}
        <div className="ak-log" ref={log} aria-live="polite">
          {!msgs.length && !busy && !error && (
            <div className="ak-empty">{mode === 'before' ? 'Что непонятно в задании? Выберите вопрос ниже или напишите свой.' : 'Хотите понять, почему ответ такой? Спросите — разберём.'}
              <small data-testid="ask-privacy">Отвечает нейросеть. Не пишите имён и сведений о себе.</small></div>
          )}
          {msgs.map((m, k) => <Bubble key={k} m={m} fresh={k === fresh} />)}
          {busy && <div className="ak-row infla" data-testid="ask-typing"><span className="ak-mini" aria-hidden="true"><Mascot mood="think" size={24} still react={false} /></span><span className="ak-dots" aria-label="Инфля думает"><i /><i /><i /></span></div>}
          {error && (
            <div className="ak-err" role="alert" data-testid={error.off ? 'ask-off' : 'ask-error'}>
              <span>{error.off ? 'Инфля скоро научится отвечать: помощник ещё не подключён.' : error.text}</span>
              {error.retry && <button type="button" onClick={retry} data-testid="ask-retry"><RotateCcw size={15} aria-hidden="true" />Ещё раз</button>}
            </div>
          )}
        </div>
        <div className="ak-chips" role="group" aria-label="Готовые вопросы">
          {chips.map((c) => <button key={c} type="button" className="ak-chip" disabled={busy || left === 0} data-testid="ask-chip" onClick={() => send(c)}>{c}</button>)}
        </div>
        <form className="ak-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea ref={input} rows={1} value={text} maxLength={MAX_Q} placeholder="Свой вопрос…" aria-label="Вопрос Инфле" data-testid="ask-input" disabled={left === 0}
            onChange={(e) => { setText(e.target.value); const el = e.target; el.style.height = 'auto'; el.style.height = `${Math.min(110, el.scrollHeight)}px`; }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <button type="submit" className="ak-send" aria-label="Спросить" disabled={busy || !text.trim() || left === 0} data-testid="ask-send"><SendHorizontal size={20} /></button>
        </form>
        {left != null && <div className="ak-left" data-testid="ask-left">{left === 0 ? 'На сегодня вопросы закончились — завтра снова' : `Осталось вопросов сегодня: ${left}`}</div>}
      </section>
    </div>
  );
}
