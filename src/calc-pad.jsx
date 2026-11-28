/* КАЛЬКУЛЯТОР — один для урока и учебника (пункт владельца 28.11, п. 9: «приведи калькулятор урока и учебника к
   одному дизайну и улучши его»). Раньше их было два: в уроке — экран в одну строку и плоские клавиши, в учебнике —
   поле выражения и свои кнопки.

   Экран в две строки, как у настоящего калькулятора: сверху выражение (его можно и набрать с клавиатуры: Enter — «В
   ответ» или «=», Esc — очистить), снизу — результат по ходу набора. Клавиши разделены по смыслу: цифры, действия
   (цвет темы), «очистить» и «стереть» (приглушены), «=» — залит цветом темы. «Стереть» держат — стирает подряд.
   «В ответ» отдаёт результат в поле ответа; подсказкой не считается: считать в уме никто не просит.

   Цвета — переменные дизайн-системы (--ds-*, --u) с запасными переменными игры (--c-*): учебник открывается и из Пути,
   и из игры. Клавиши — ещё и .ds-key, экран — .lp-calc-screen: темы урока (src/learn-skins.jsx) красят их по-своему.
   На телефоне системная клавиатура не выезжает (inputMode="none"): клавиши — на экране. */
import React, { useState } from 'react';
import { Delete } from 'lucide-react';
import { useHoldRepeat } from './lib/hold.js';
import { Audio } from './MacroSimulator.jsx';
import { evalExpr, fmtResult, pressRoot } from './learn/calc.js';

const ROWS = [['7', '8', '9', '÷', '⌫'], ['4', '5', '6', '×', 'C'], ['1', '2', '3', '−', '('], ['0', ',', '^', '+', ')'], ['√', '=']];
const LABEL = { '÷': 'Разделить', '×': 'Умножить', '−': 'Вычесть', '+': 'Прибавить', '^': 'Степень', '√': 'Квадратный корень', '=': 'Равно', '⌫': 'Стереть символ', C: 'Очистить' };
const TYPE = { '÷': '/', '×': '*', '−': '-' };
const kindOf = (k) => (k === '=' ? 'eq' : k === 'C' || k === '⌫' ? 'fn' : '÷×−+^√()'.includes(k) ? 'op' : 'num');
const clean = (s) => s.replace(/[^0-9.,+\-−*/×÷:^√()\s]/g, '').slice(0, 40);
const shownExpr = (e) => e.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');

const U = 'var(--u, var(--c-gold, #9C7218))';
const CARD = 'var(--ds-card, var(--c-panel, #fff))';
const CARD2 = 'var(--ds-card2, var(--c-panel-alt, rgba(0,0,0,.045)))';
const RULE = 'var(--ds-rule2, var(--c-border, #d9cfbd))';
export const CALC_CSS = `
  .cp { max-width: 340px; margin: 6px auto 2px; padding: 9px; border-radius: 18px; background: ${CARD}; border: 1px solid ${RULE};
    box-shadow: 0 12px 26px -20px var(--ds-shade, rgba(0,0,0,.4)); color: var(--ds-ink, var(--c-text, #2a2118)); box-sizing: border-box; }
  .cp-screen { display: block; border-radius: 12px; padding: 5px 12px 6px; margin-bottom: 8px; background: ${CARD2}; border: 1px solid ${RULE};
    box-shadow: inset 0 2px 5px rgba(0,0,0,.06); transition: border-color .15s, box-shadow .15s; }
  .cp-screen:focus-within { border-color: ${U}; box-shadow: inset 0 2px 5px rgba(0,0,0,.06), 0 0 0 3px color-mix(in srgb, ${U} 20%, transparent); }
  .cp-expr { display: block; width: 100%; box-sizing: border-box; border: 0; outline: 0; background: none; padding: 0; margin: 0; text-align: right;
    font: 500 14px/1.35 var(--ds-mono, monospace); color: var(--ds-ink2, var(--c-muted, #6b5d4a)); caret-color: ${U}; }
  .cp .cp-expr:focus, .cp .cp-expr:focus-visible { outline: none; box-shadow: none; }
  .cp-expr::placeholder { color: var(--ds-ink3, var(--c-faint, #9a8c78)); opacity: 1; }
  .cp-val { text-align: right; font: 700 24px/1.2 var(--ds-mono, monospace); letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 29px; }
  .cp-val[data-empty="true"] { color: var(--ds-ink3, var(--c-muted, #9a8c78)); }
  .cp-keys { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .cp .cp-key { min-height: 44px; padding: 0; display: grid; place-items: center; font: 600 18px/1 var(--ds-mono, monospace); color: inherit; background: ${CARD};
    border: 1px solid ${RULE}; border-radius: 11px; box-shadow: 0 2px 0 ${RULE}; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
    transition: transform .07s ease, box-shadow .07s ease, background-color .12s; user-select: none; -webkit-user-select: none; }
  .cp .cp-key:hover:not(:disabled) { background: ${CARD2}; }
  .cp .cp-key:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 0 0 ${RULE}; }
  .cp .cp-key:focus-visible { outline: 2px solid ${U}; outline-offset: 2px; }
  .cp .cp-key:disabled { opacity: .5; cursor: default; }
  .cp .cp-key.op { color: var(--u-ink, var(--c-gold, #8A5E0A)); background: color-mix(in srgb, ${U} 9%, ${CARD}); border-color: color-mix(in srgb, ${U} 34%, ${RULE}); }
  .cp .cp-key.fn { color: var(--ds-ink2, var(--c-muted, #6b5d4a)); font-size: 16px; }
  .cp .cp-key.eq { color: #fff; background: ${U}; border-color: color-mix(in srgb, ${U} 70%, #000); box-shadow: 0 2px 0 color-mix(in srgb, ${U} 60%, #000); }
  .cp .cp-key.eq.wide { grid-column: span 4; }
  .cp .cp-use { grid-column: span 3; min-height: 44px; border-radius: 11px; padding: 6px 8px; font: 700 15px/1.2 var(--ds-sans, sans-serif); color: #fff; cursor: pointer;
    background: var(--ds-ok-btn, var(--c-teal, #2E7D5B)); border: 1px solid color-mix(in srgb, var(--ds-ok-btn, var(--c-teal, #2E7D5B)) 70%, #000);
    box-shadow: 0 2px 0 color-mix(in srgb, var(--ds-ok-btn, var(--c-teal, #2E7D5B)) 60%, #000); transition: transform .07s, box-shadow .07s, opacity .15s; touch-action: manipulation; }
  .cp .cp-use:active:not(:disabled) { transform: translateY(2px); box-shadow: none; }
  .cp .cp-use:disabled { opacity: .45; cursor: default; }
  @media (prefers-reduced-motion: reduce) { .cp .cp-key, .cp .cp-use, .cp-screen { transition: none; } }
`;

/* onUse — «В ответ» (без него последней строкой «=» во всю ширину); book — названия для автотестов учебника */
export function CalcPad({ onUse = null, useLabel = 'В ответ', disabled = false, book = false }) {
  const [expr, setExpr] = useState('');
  const v = evalExpr(expr);
  const result = v != null ? fmtResult(v).replace('−', '-') : null;
  const press = (k) => {
    if (disabled) return;
    Audio.play('tick');
    if (k === 'C') setExpr('');
    else if (k === '⌫') setExpr((e) => e.slice(0, -1));
    else if (k === '=') { if (result != null) setExpr(result); }
    else if (k === '√') setExpr((e) => pressRoot(e));
    else setExpr((e) => (e.length < 40 ? e + (TYPE[k] || k) : e));
  };
  const use = () => { if (result == null || !onUse || disabled) return; Audio.play('click'); onUse(result); };
  const hold = useHoldRepeat(() => press('⌫'));
  const id = book ? { root: 'tb-calc', value: 'tb-calc-value', use: 'tb-calc-use' } : { root: 'calculator', value: 'calc-value', use: 'calc-use' };
  return (
    <div className="cp" data-testid={id.root}>
      <style>{CALC_CSS}</style>
      <label className="cp-screen lp-calc-screen">
        <input className="cp-expr" value={shownExpr(expr)} inputMode="none" autoComplete="off" spellCheck={false} disabled={disabled}
          aria-label="Выражение для калькулятора" placeholder="например, (120−60)÷2" data-testid={book ? undefined : 'calc-expr'}
          onChange={(e) => setExpr(clean(e.target.value).replace(/×/g, '*').replace(/÷|:/g, '/').replace(/−/g, '-'))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (onUse) use(); else press('='); }
            if (e.key === 'Escape' && expr) { e.preventDefault(); e.stopPropagation(); setExpr(''); }
          }} />
        <div className="cp-val ds-num" data-testid={id.value} data-empty={String(v == null)} aria-live="polite">{v != null ? `= ${fmtResult(v)}` : expr ? '…' : '0'}</div>
      </label>
      <div className="cp-keys" role="group" aria-label="Калькулятор">
        {ROWS.flat().map((k) => (
          <button key={k} type="button" className={`ds-key cp-key ${kindOf(k)}${k === '=' && !onUse ? ' wide' : ''}`} disabled={disabled} data-calc={k} aria-label={LABEL[k] || k}
            {...(k === '⌫' ? hold : { onClick: () => press(k) })}>{k === '⌫' ? <Delete size={18} aria-hidden="true" /> : k}</button>
        ))}
        {onUse && <button type="button" className="cp-use" disabled={disabled || result == null} data-testid={id.use} onClick={use}>{useLabel}</button>}
      </div>
    </div>
  );
}
