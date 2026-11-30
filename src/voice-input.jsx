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
  /* распознаваемое — последние слова целиком, без «…»: длинная фраза уходит влево, а не обрывается троеточием */
  .vi-bar-t > span { display: block; color: #F6EEDC; }
  .vi-bar-t > span.vi-heard { display: flex; justify-content: flex-end; overflow: hidden; white-space: nowrap; animation: vi-in .2s ease-out;
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 22px); mask-image: linear-gradient(90deg, transparent, #000 22px); }
  .vi-bar-t > span.vi-heard > span { flex: none; }
  @keyframes vi-in { from { opacity: .3; } }
  .vi-clock { font-style: normal; font-variant-numeric: tabular-nums; color: rgba(246,238,220,.55); letter-spacing: .04em; margin-left: 6px; }
  .vi-bar.slim { width: min(420px, calc(100vw - 24px)); }
  .vi-wavebars i:nth-child(6) { animation-delay: .6s; } .vi-wavebars i:nth-child(7) { animation-delay: .72s; }
  .vi-bar-t > span.hint { color: rgba(246,238,220,.6); }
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
export function VoiceButton({ onText, onLive, onError, onListen, disabled = false, className = '', label = 'Сказать голосом', testid = 'voice' }) {
  const [on, setOn] = useState(false);
  const [secs, setSecs] = useState(0);
  const [heard, setHeard] = useState('');
  const [hot, setHot] = useState(false);
  const [err, setErr] = useState('');
  const rec = useRef(null);
  const want = useRef(false); // ученик ещё не нажал «Готово»
  const restarts = useRef(0);
  const cb = useRef({ onText, onLive, onError, onListen }); cb.current = { onText, onLive, onError, onListen };
  useEffect(() => { if (cb.current.onListen) cb.current.onListen(on); }, [on]);
  // сколько уже слушаем — в полосе «Слушаю» (видно, что запись идёт, даже когда молчите)
  useEffect(() => { if (!on) { setSecs(0); return undefined; } const t0 = Date.now(); const id = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 500); return () => clearInterval(id); }, [on]);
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
      /* в полосе — только то, что ещё распознаётся: готовая фраза уже в поле, второй раз внизу её не держим (жалоба 01.12:
         «текст уже в комментарии, а внизу он всё ещё есть; скажешь ещё — он весь исчезнет») */
      setHeard(live.trim());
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
  /* поле само показывает, что слышно (onLive), — полоса короткая: волна, «Слушаю», время и «Готово», без второго текста
     (жалоба 01.12, «Сообщить об ошибке»: «то, что говорю, уходит в троеточие; текст должен появляться плавно») */
  const inField = !!onLive;
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const bar = on && typeof document !== 'undefined' ? createPortal(
    <div className={`vi-bar${hot ? ' hot' : ''}${inField ? ' slim' : ''}`} role="status" aria-live="polite" data-testid={`${testid}-bar`}>
      <span className="vi-wavebars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span>
      <span className="vi-bar-t"><b>Слушаю <em className="vi-clock" data-testid={`${testid}-clock`}>{clock}</em></b>
        {!inField && heard ? <span className="vi-heard" data-testid={`${testid}-heard`}><span>{heard}</span></span>
          : <span className="hint">{inField ? 'Текст появляется в поле — паузы не мешают' : 'Говорите сколько нужно — паузы не мешают'}</span>}</span>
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

/* что слышно прямо сейчас — в самом поле, бледно, слово за словом (каждое новое проявляется), с мигающей кареткой; фраза
   готова — уходит в текст поля, а эта строка пустеет (жалоба 01.12: «текст должен идти и появляться плавно») */
export const LIVE_CSS = `
  .vi-live-line { display: block; min-height: 1.35em; font-style: italic; color: var(--vi-live, currentColor); opacity: .62; overflow-wrap: anywhere; }
  .vi-live-line i { font-style: inherit; animation: vi-word .28s ease-out both; }
  @keyframes vi-word { from { opacity: 0; filter: blur(3px); } }
  .vi-caret { display: inline-block; width: 2px; height: 1.05em; margin-left: 2px; vertical-align: -2px; background: var(--vi-on, #D2503C); border-radius: 1px; animation: vi-blink 1s steps(1) infinite; }
  @keyframes vi-blink { 50% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .vi-live-line i { animation: none; } .vi-caret { animation: none; } }
`;
export function LiveText({ text, testid = 'voice-live', className = '' }) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  return (
    <span className={`vi-live-line${className ? ` ${className}` : ''}`} aria-live="polite" data-testid={testid}>
      <style>{LIVE_CSS}</style>
      {words.map((w, i) => <i key={i}>{w}{' '}</i>)}<span className="vi-caret" aria-hidden="true" />
    </span>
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
