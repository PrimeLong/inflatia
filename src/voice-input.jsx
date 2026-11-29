/* ГОЛОСОВОЙ ВВОД (пункт владельца 29.11, п. 10: «в „Сообщить об ошибке“ и везде, где нужно печатать, — распознаватель голоса,
   чтобы можно было сказать, а не написать, и в нейросеть тоже»). Кнопка-микрофон рядом с полем: касание — слушаем, ещё касание
   или пауза — стоп; распознанный текст дописывается в поле. Распознаёт сам браузер (Web Speech API, русский язык): в Chrome
   и Edge звук для распознавания уходит на серверы поставщика браузера — так и сказано на странице «Данные и
   конфиденциальность». Браузер распознавания не умеет (Firefox, часть телефонов) — кнопки нет вовсе. */
import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

const Recognition = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
export const voiceSupported = () => !!Recognition();

export const VOICE_CSS = `
  .vi-btn { position: relative; flex: none; width: 38px; height: 38px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer;
    color: var(--vi-ink, var(--ds-ink2)); background: var(--vi-bg, color-mix(in srgb, var(--ds-ink) 7%, transparent)); transition: background-color .15s, color .15s, transform .1s; }
  .vi-btn:active { transform: scale(.92); }
  .vi-btn:focus-visible { outline: 2px solid var(--vi-ring, var(--ds-sel-rule, var(--u))); outline-offset: 2px; }
  .vi-btn.on { color: #fff; background: var(--vi-on, #D2503C); }
  /* слушаем — от кнопки расходятся волны, их размер — громкость голоса */
  .vi-btn.on::before, .vi-btn.on::after { content: ''; position: absolute; inset: 0; border-radius: 50%; pointer-events: none; border: 2px solid var(--vi-on, #D2503C);
    animation: vi-wave 1.4s ease-out infinite; }
  .vi-btn.on::after { animation-delay: .7s; }
  @keyframes vi-wave { from { transform: scale(1); opacity: .7; } to { transform: scale(1.9); opacity: 0; } }
  .vi-live { font-style: italic; opacity: .7; }
  @media (prefers-reduced-motion: reduce) { .vi-btn.on::before, .vi-btn.on::after { animation: none; opacity: 0; } }
`;

/* onText(final) — распознанная фраза (дописать в поле); onLive(interim) — то, что слышно прямо сейчас (показать бледно);
   onError(text) — что не так (нет доступа к микрофону и т. п.) */
export function VoiceButton({ onText, onLive, onError, disabled = false, className = '', label = 'Сказать голосом', testid = 'voice' }) {
  const [on, setOn] = useState(false);
  const rec = useRef(null);
  const cb = useRef({ onText, onLive, onError }); cb.current = { onText, onLive, onError };
  useEffect(() => () => { try { if (rec.current) rec.current.abort(); } catch { /* уже остановлен */ } }, []);
  if (!voiceSupported()) return null;
  const stop = () => { try { if (rec.current) rec.current.stop(); } catch { /* уже остановлен */ } };
  const start = () => {
    const R = Recognition(); if (!R) return;
    const r = new R();
    r.lang = 'ru-RU'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = (e) => {
      let fin = ''; let live = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) fin += t; else live += t;
      }
      if (live && cb.current.onLive) cb.current.onLive(live);
      if (fin) { if (cb.current.onLive) cb.current.onLive(''); if (cb.current.onText) cb.current.onText(fin.trim()); }
    };
    r.onerror = (e) => {
      const why = e && e.error === 'not-allowed' ? 'Нет доступа к микрофону — разрешите его в настройках браузера'
        : e && e.error === 'no-speech' ? 'Ничего не услышала — попробуйте ещё раз' : e && e.error === 'network' ? 'Распознаванию нужна сеть' : null;
      if (why && cb.current.onError) cb.current.onError(why);
    };
    r.onend = () => { setOn(false); if (cb.current.onLive) cb.current.onLive(''); rec.current = null; };
    rec.current = r;
    try { r.start(); setOn(true); } catch { setOn(false); }
  };
  return (
    <>
      <style>{VOICE_CSS}</style>
      <button type="button" className={`vi-btn${on ? ' on' : ''}${className ? ` ${className}` : ''}`} disabled={disabled} aria-pressed={on} aria-label={on ? 'Остановить запись голоса' : label}
        title={on ? 'Говорите — касание, чтобы остановить' : label} data-testid={testid} onClick={() => (on ? stop() : start())}>
        {on ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
      </button>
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
