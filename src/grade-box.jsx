/* ПРОВЕРКА ПИСЬМЕННОГО ОТВЕТА НЕЙРОСЕТЬЮ (пункт владельца 29.11, п. 9: «у нас появилась нейросеть — можно начать проверку
   письменных заданий»; п. 8: письменные задания ЕГЭ и ОГЭ). Ответ ученика уходит на сервер (api/ask.js, action: 'grade')
   вместе с заданием и критериями; Инфля ставит баллы по каждому критерию и пишет, что получилось и что добавить.
   Помощник не подключён, нет аккаунта — блока нет: остаётся образец ответа, как раньше.
   Проверка вопросов не тратит, но одно задание (task.id) Инфля проверяет не чаще раза в сутки (пункт владельца 29.11, вечер):
   уже проверено сегодня — блок говорит об этом, ученик сверяется с образцом сам; на Пути урок даёт другое задание
   (src/learn/open-alts.js), в «ЕГЭ и ОГЭ» — «Другое задание». Что проверено сегодня — помнит устройство (ems-graded),
   сервер держит то же правило сам (api/ask.js). */
import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Mascot } from './mascot.jsx';
import { loadAccount } from './account.jsx';
import { askOn } from './ask-on.js';

// что Инфля проверила сегодня — на этом устройстве: { id задания: день }
const GRADED_KEY = 'ems-graded';
const today = () => new Date().toISOString().slice(0, 10);
function readGraded() { try { const v = JSON.parse(localStorage.getItem(GRADED_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
export const gradedToday = (id) => !!id && readGraded()[id] === today();
export function markGraded(id) {
  if (!id) return;
  const d = today();
  // старые дни — долой: хранится только сегодняшнее
  const next = Object.fromEntries(Object.entries(readGraded()).filter(([, v]) => v === d));
  next[id] = d;
  try { localStorage.setItem(GRADED_KEY, JSON.stringify(next)); } catch { /* нет хранилища — сервер всё равно не проверит дважды */ }
}
export const USED_TEXT = 'Эту работу Инфля сегодня уже проверила. Сверьтесь с образцом и критериями сами — завтра можно снова.';

// критерии для открытых вопросов урока («Как бы вы поступили?»), у которых своих нет
export const OPEN_CRITERIA = [
  { name: 'Ответ по существу вопроса: выбор назван', max: 1 },
  { name: 'Объяснение «почему» опирается на идею урока', max: 1 },
  { name: 'В рассуждении нет экономических ошибок', max: 1 },
];

export const GRADE_CSS = `
  .gb { margin-top: 12px; padding: 12px 14px; border-radius: 16px; background: color-mix(in srgb, var(--ds-card) 92%, transparent);
    border: 1px solid color-mix(in srgb, var(--ds-gold, #C9A227) 35%, var(--ds-rule2)); color: var(--ds-ink); text-align: left; }
  .gb-head { display: flex; align-items: center; gap: 10px; }
  .gb-head b { font: 700 15px/1.25 var(--ds-sans); }
  .gb-score { margin-left: auto; font: 700 20px/1 var(--ds-mono); font-variant-numeric: tabular-nums; color: var(--ds-ink); }
  .gb-score small { font-size: 13px; color: var(--ds-ink2); font-weight: 500; }
  .gb-crit { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; }
  .gb-crit li { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; font: 14px/1.4 var(--ds-sans); }
  .gb-pts { grid-row: span 2; align-self: start; min-width: 34px; padding: 2px 6px; border-radius: 8px; text-align: center; font: 700 13px/1.4 var(--ds-mono); }
  .gb-pts.full { background: var(--ds-ok-bg, #E3F4EA); color: var(--ds-ok, #2B8A5E); }
  .gb-pts.part { background: color-mix(in srgb, var(--ds-gold, #C9A227) 18%, transparent); color: #8A6510; }
  .gb-pts.zero { background: var(--ds-bad-bg, #FBE7E3); color: var(--ds-bad, #B03A2E); }
  .gb-why { color: var(--ds-ink2); font-size: 13.5px; }
  .gb-comment { margin: 10px 0 0; font: 14.5px/1.5 var(--ds-sans); }
  .gb-wait { display: flex; align-items: center; gap: 10px; font: 600 14px var(--ds-sans); color: var(--ds-ink2); }
  .gb-coin { width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #FFF1BC, #DDAF3E 58%, #946E10); box-shadow: inset 0 0 0 1.2px #8E690F;
    animation: gb-flip 1s linear infinite; }
  @keyframes gb-flip { 0%, 100% { transform: scaleX(1); } 25% { transform: scaleX(.1); } 50% { transform: scaleX(-1); } 75% { transform: scaleX(-.1); } }
  .gb-err { display: flex; align-items: center; gap: 10px; font: 14px/1.4 var(--ds-sans); color: var(--ds-ink2); }
  .gb-err button { margin-left: auto; border: 0; background: none; font: 700 14px var(--ds-sans); color: var(--u-ink, var(--ds-ink)); cursor: pointer; display: inline-flex; gap: 4px; align-items: center; }
  @media (prefers-reduced-motion: reduce) { .gb-coin { animation: none; } }
`;

/* task — { id, prompt, criteria, sample, test, no, text }; work — ответ ученика. Проверка запускается сама, когда блок
   появился (ответ отправлен); onGrade(grade) — результат (урок может его записать); onUsed() — задание сегодня уже проверено */
/* onPhase(phase) — что с проверкой: 'off' (помощника нет — сверка сама), 'wait', 'done', 'used', 'error': учебник прячет
   самопроверку, пока Инфля проверяет и когда проверила (пункт владельца 29.11, вечер: «кнопка „ваше объяснение говорит о том
   же“ появилась ещё до проверки — я бы всё равно мог поставить свою оценку») */
export function GradeBox({ task, work, onGrade = null, onUsed = null, onPhase = null, testid = 'grade-box' }) {
  const [on, setOn] = useState(false);
  const [st, setSt] = useState(() => (gradedToday(task.id) ? { phase: 'used', text: USED_TEXT } : { phase: 'wait' }));
  const started = useRef(false);
  const run = async () => {
    const account = loadAccount(); if (!account) return;
    if (gradedToday(task.id)) { setSt({ phase: 'used', text: USED_TEXT }); if (onUsed) onUsed(); return; }
    setSt({ phase: 'wait' });
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ token: account.token, action: 'grade', context: { id: task.id, prompt: task.prompt, criteria: task.criteria, sample: task.sample, test: task.test, no: task.no, text: task.text }, work }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.grade) { markGraded(task.id); setSt({ phase: 'done', grade: d.grade }); if (onGrade) onGrade(d.grade); return; }
      // сервер: эту работу сегодня уже проверяли (другое устройство) или проверок на сегодня хватит
      if (r.status === 429 && d.again) { markGraded(task.id); setSt({ phase: 'used', text: d.error || USED_TEXT }); if (onUsed) onUsed(); return; }
      setSt({ phase: 'error', text: d.error || 'Не получилось проверить', retry: r.status >= 500 || (r.status === 429 && !d.again) });
    } catch { setSt({ phase: 'error', text: 'Нет связи — проверка не прошла', retry: true }); }
  };
  const phaseCb = useRef(onPhase); phaseCb.current = onPhase;
  useEffect(() => { if (on && phaseCb.current) phaseCb.current(st.phase); }, [on, st.phase]);
  useEffect(() => {
    if (!loadAccount() || !String(work || '').trim()) { if (phaseCb.current) phaseCb.current('off'); return undefined; }
    let live = true;
    askOn().then((v) => {
      if (!live) return;
      if (!v) { if (phaseCb.current) phaseCb.current('off'); return; }
      setOn(true);
      if (gradedToday(task.id)) { if (onUsed) onUsed(); return; }
      if (!started.current) { started.current = true; run(); }
    });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return null;
  const g = st.grade;
  return (
    <div className="gb" data-testid={testid} data-phase={st.phase} data-points={g ? g.points : undefined}>
      <style>{GRADE_CSS}</style>
      {st.phase === 'wait' && <div className="gb-wait" role="status"><i className="gb-coin" aria-hidden="true" />Инфля проверяет ответ…</div>}
      {st.phase === 'used' && <div className="gb-err" role="status" data-testid="grade-used"><Mascot mood="hello" size={26} still react={false} />{st.text}</div>}
      {st.phase === 'error' && (
        <div className="gb-err" role="alert">{st.text}{st.retry && <button type="button" onClick={run} data-testid="grade-retry"><RotateCcw size={14} aria-hidden="true" />Ещё раз</button>}</div>
      )}
      {st.phase === 'done' && g && (
        <>
          <div className="gb-head">
            <Mascot mood={g.points === g.max ? 'joy' : g.points ? 'hello' : 'cheer'} size={30} still react={false} />
            <b>Инфля проверила</b>
            <span className="gb-score" data-testid="grade-score">{g.points}<small> из {g.max}</small></span>
          </div>
          <ul className="gb-crit">
            {g.criteria.map((k, i) => (
              <li key={i}>
                <span className={`gb-pts ${k.got === k.max ? 'full' : k.got ? 'part' : 'zero'}`}>{k.got}/{k.max}</span>
                <span>{k.name}</span>
                {k.why && <span className="gb-why">{k.why}</span>}
              </li>
            ))}
          </ul>
          {g.comment && <p className="gb-comment" data-testid="grade-comment">{g.comment}</p>}
        </>
      )}
    </div>
  );
}
