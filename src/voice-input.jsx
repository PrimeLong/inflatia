/* ГОЛОСОВОЙ ВВОД (пункт владельца 29.11, п. 10: «в „Сообщить об ошибке“ и везде, где нужно печатать, — распознаватель голоса»;
   вечер: «нужно без остановки говорить — стоит на секунду замолчать, и он всё выдаёт; анимации нет; хочу, чтобы голосовой режим
   включался и можно было говорить сколько угодно, пока не нажмёшь „Готово“»).

   Касание микрофона — слушаем, сколько нужно: паузы не останавливают (continuous; браузер всё равно иногда закрывает сеанс —
   тогда тихо начинаем новый). Остановить — ещё раз микрофон или «Готово» в полосе внизу экрана. Пока слушаем, внизу — полоса
   «Слушаю»: волна (сильнее, когда слышен голос) и то, что сейчас распознаётся; распознанное дописывается в поле фразами.
   Распознаёт сам браузер (Web Speech API, русский язык): в Chrome и Edge звук уходит на серверы поставщика браузера — так и
   сказано на странице «Данные и конфиденциальность». Браузер распознавания не умеет (Firefox, часть телефонов) — кнопки нет.
   Разрешение на микрофон даёт заголовок Permissions-Policy: microphone=(self) (vercel.json, server/headers.js). */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Check } from 'lucide-react';

const Recognition = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
export const voiceSupported = () => !!Recognition();
// браузер закрыл сеанс сам (пауза, сеть) — начинаем новый, но не бесконечно: защита от петли при постоянной ошибке
const MAX_RESTARTS = 40;

export const VOICE_CSS = `
  .vi-btn { position: relative; flex: none; width: 38px; height: 38px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer;
    color: var(--vi-ink, var(--ds-ink2)); background: var(--vi-bg, color-mix(in srgb, var(--ds-ink) 7%, transparent)); transition: background-color .15s, color .15s, transform .1s; }
  .vi-btn:active { transform: scale(.92); }
  .vi-btn:focus-visible { outline: 2px solid var(--vi-ring, var(--ds-sel-rule, var(--u))); outline-offset: 2px; }
  .vi-btn.on { color: #fff; background: var(--vi-on, #D2503C); }
  .vi-btn.on::before, .vi-btn.on::after { content: ''; position: absolute; inset: 0; border-radius: 50%; pointer-events: none; border: 2px solid var(--vi-on, #D2503C);
    animation: vi-wave 1.4s ease-out infinite; }
  .vi-btn.on::after { animation-delay: .7s; }
  @keyframes vi-wave { from { transform: scale(1); opacity: .7; } to { transform: scale(1.9); opacity: 0; } }
  .vi-live { font-style: italic; opacity: .7; }
  /* полоса «Слушаю» — внизу экрана, поверх всего: видно, что запись идёт, что слышно, и как закончить */
  .vi-bar { position: fixed; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 2147483000;
    width: min(560px, calc(100vw - 24px)); display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px; padding: 10px 10px 10px 16px;
    border-radius: 22px; background: #1E1A17; color: #F6EEDC; box-shadow: 0 14px 40px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,255,255,.08);
    font: 500 15px/1.35 var(--ds-sans, system-ui); animation: vi-up .22s cubic-bezier(.2,.9,.3,1.2); }
  @keyframes vi-up { from { opacity: 0; transform: translate(-50%, 14px) scale(.97); } }
  .vi-wavebars { display: flex; align-items: center; gap: 3px; height: 28px; }
  .vi-wavebars i { width: 4px; height: 8px; border-radius: 3px; background: #E8BC55; animation: vi-bar 1.1s ease-in-out infinite; }
  .vi-wavebars i:nth-child(2) { animation-delay: .12s; } .vi-wavebars i:nth-child(3) { animation-delay: .24s; }
  .vi-wavebars i:nth-child(4) { animation-delay: .36s; } .vi-wavebars i:nth-child(5) { animation-delay: .48s; }
  .vi-bar.hot .vi-wavebars i { animation-duration: .55s; background: #FFD877; }
  @keyframes vi-bar { 0%, 100% { height: 6px; } 50% { height: 22px; } }
  .vi-bar-t { min-width: 0; }
  .vi-bar-t b { display: block; font: 700 12px/1.2 var(--ds-sans, system-ui); letter-spacing: .12em; text-transform: uppercase; color: #E8BC55; margin-bottom: 2px; }
  .vi-bar-t span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: #F6EEDC; }
  .vi-bar-t span.hint { color: rgba(246,238,220,.6); }
  .vi-done { display: inline-flex; align-items: center; gap: 6px; border: 0; cursor: pointer; padding: 10px 14px; border-radius: 14px; background: #E8BC55; color: #1E1A17; font: 700 14px var(--ds-sans, system-ui); }
  .vi-done:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  .vi-err { position: fixed; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 2147483000; max-width: calc(100vw - 24px);
    padding: 10px 14px; border-radius: 14px; background: #3A1D18; color: #FFD9CF; font: 600 14px/1.35 var(--ds-sans, system-ui); box-shadow: 0 10px 30px rgba(0,0,0,.3); }
  @media (prefers-reduced-motion: reduce) { .vi-btn.on::before, .vi-btn.on::after { animation: none; opacity: 0; } .vi-wavebars i, .vi-bar { animation: none; } .vi-wavebars i { height: 14px; } }
`;

const WHY = {
  'not-allowed': 'Нет доступа к микрофону — разрешите его для сайта в настройках браузера',
  'service-not-allowed': 'Браузер не разрешает распознавание речи — попробуйте Chrome или Edge',
  'audio-capture': 'Микрофон не найден — проверьте, что он подключён',
  network: 'Распознаванию нужна сеть — проверьте подключение',
};

/* onText(phrase) — распознанная фраза (дописать в поле); onLive(interim) — что слышно прямо сейчас (если поле показывает сам);
   onError(text) — что не так; без onError ошибка видна плашкой внизу */
export function VoiceButton({ onText, onLive, onError, disabled = false, className = '', label = 'Сказать голосом', testid = 'voice' }) {
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState('');
  const [hot, setHot] = useState(false);
  const [err, setErr] = useState('');
  const rec = useRef(null);
  const want = useRef(false); // ученик ещё не нажал «Готово»
  const restarts = useRef(0);
  const cb = useRef({ onText, onLive, onError }); cb.current = { onText, onLive, onError };
  const hotTimer = useRef(0);
  const finish = () => {
    want.current = false;
    try { if (rec.current) rec.current.stop(); } catch { /* уже остановлен */ }
    setOn(false); setHeard(''); setHot(false);
    if (cb.current.onLive) cb.current.onLive('');
  };
  useEffect(() => () => { want.current = false; try { if (rec.current) rec.current.abort(); } catch { /* уже остановлен */ } clearTimeout(hotTimer.current); }, []);
  useEffect(() => { if (!err) return undefined; const t = setTimeout(() => setErr(''), 4500); return () => clearTimeout(t); }, [err]);
  // ушли со вкладки — запись останавливаем: микрофон не должен слушать фоном
  useEffect(() => {
    if (!on || typeof document === 'undefined') return undefined;
    const vis = () => { if (document.hidden) finish(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!voiceSupported()) return null;
  const fail = (text) => { if (cb.current.onError) cb.current.onError(text); else setErr(text); };
  const listen = () => {
    const R = Recognition(); if (!R) return;
    const r = new R();
    r.lang = 'ru-RU'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    r.onresult = (e) => {
      let fin = ''; let live = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) fin += t; else live += t;
      }
      setHot(true); clearTimeout(hotTimer.current); hotTimer.current = setTimeout(() => setHot(false), 700);
      setHeard(live.trim() || fin.trim());
      if (cb.current.onLive) cb.current.onLive(live);
      if (fin.trim() && cb.current.onText) cb.current.onText(fin.trim());
    };
    r.onspeechstart = () => setHot(true);
    r.onerror = (e) => {
      const code = e && e.error;
      // тишина и обрыв — не ошибка: сеанс начнётся заново, пока ученик не нажал «Готово»
      if (code === 'no-speech' || code === 'aborted') return;
      if (WHY[code]) { want.current = false; fail(WHY[code]); }
    };
    r.onend = () => {
      rec.current = null;
      if (want.current && restarts.current < MAX_RESTARTS) { restarts.current += 1; try { listen(); return; } catch { /* не вышло — закончим */ } }
      want.current = false; setOn(false); setHeard(''); setHot(false);
      if (cb.current.onLive) cb.current.onLive('');
    };
    rec.current = r;
    r.start();
  };
  const start = () => {
    want.current = true; restarts.current = 0; setErr('');
    try { listen(); setOn(true); } catch { want.current = false; setOn(false); fail('Не получилось включить микрофон — попробуйте ещё раз'); }
  };
  const bar = on && typeof document !== 'undefined' ? createPortal(
    <div className={`vi-bar${hot ? ' hot' : ''}`} role="status" aria-live="polite" data-testid={`${testid}-bar`}>
      <span className="vi-wavebars" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      <span className="vi-bar-t"><b>Слушаю</b>{heard ? <span data-testid={`${testid}-heard`}>{heard}</span> : <span className="hint">Говорите сколько нужно — паузы не мешают</span>}</span>
      <button type="button" className="vi-done" onClick={finish} data-testid={`${testid}-done`}><Check size={16} aria-hidden="true" />Готово</button>
    </div>, document.body) : null;
  const errBox = err && typeof document !== 'undefined' ? createPortal(<div className="vi-err" role="alert" data-testid={`${testid}-error`}>{err}</div>, document.body) : null;
  return (
    <>
      <style>{VOICE_CSS}</style>
      <button type="button" className={`vi-btn${on ? ' on' : ''}${className ? ` ${className}` : ''}`} disabled={disabled} aria-pressed={on} aria-label={on ? 'Закончить запись голоса' : label}
        title={on ? 'Слушаю — касание, чтобы закончить' : label} data-testid={testid} onClick={() => (on ? finish() : start())}>
        {on ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
      </button>
      {bar}{errBox}
    </>
  );
}

// дописать фразу к тексту поля: с пробелом, первая буква фразы — заглавная, если поле пустое или кончается точкой
export function appendSpoken(text, phrase) {
  const t = String(text || ''); const p = String(phrase || '').trim();
  if (!p) return t;
  const sentence = !t.trim() || /[.!?…]\s*$/.test(t);
  const head = sentence ? p.charAt(0).toUpperCase() + p.slice(1) : p;
  return t.trim() ? `${t.replace(/\s+$/, '')} ${head}` : head;
}
