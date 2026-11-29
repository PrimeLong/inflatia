/* ЕГЭ И ОГЭ ПО ЭКОНОМИКЕ (пункт владельца 29.11, п. 8: «добавь уж все задания из ЕГЭ и ОГЭ по экономике, в том числе
   письменные, у нас ведь нейросеть»). Вкладка «Задания» → «ЕГЭ и ОГЭ».

   Часть 1 — задания с кратким ответом (суждения, соответствие, ситуации, диаграммы): тренировка из заданий экзамена
   пройденных уроков (src/learn/course.js, buildExamDrill; урок — mode: 'exam' в src/learn-lesson.jsx).
   Часть 2 — письменные задания по образцу экзамена (src/learn/exam-write.js): график спроса и предложения, три примера,
   задача, сложный план, обоснование; в ОГЭ — смысл понятия и таблица опроса. Ответ проверяет Инфля по критериям
   экзамена (src/grade-box.jsx); помощник не подключён — после ответа видны критерии и образец, ученик сверяется сам.
   Ответ можно сказать голосом (src/voice-input.jsx). Лучший балл по заданию — на устройстве (exam-write.js, saveWrite). */
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, ClipboardCheck, PenLine, RotateCcw, Play } from 'lucide-react';
import { Audio } from './MacroSimulator.jsx';
import { TopBar, IconButton, Button, Card } from './ds.jsx';
import { placeOf } from './ds-tokens.js';
import { useHistoryLayer } from './lib/route.js';
import { UNITS, UNIT_BY_ID, examDrillIds, EXAM_DRILL_MAX, EXERCISES } from './learn/course.js';
import { EXAM_WRITE, EXAM_WRITE_BY_ID, formOf, maxOf, writeNumbers, loadWrites, saveWrite, taskText } from './learn/exam-write.js';
import { GradeBox, gradedToday } from './grade-box.jsx';
import { VoiceButton, appendSpoken } from './voice-input.jsx';
import { askOn } from './ask-on.js';
import { loadAccount } from './account.jsx';
import { plural } from './lib/plural.js';

const CSS = `
  .xp-seg { display: inline-flex; padding: 4px; gap: 4px; border-radius: 14px; background: color-mix(in srgb, var(--ds-ink) 6%, transparent); margin: 4px 0 12px; }
  .xp-seg button { border: 0; background: none; padding: 8px 18px; border-radius: 10px; font: 700 15px var(--ds-sans); color: var(--ds-ink2); cursor: pointer; }
  .xp-seg button[aria-pressed="true"] { background: var(--ds-card); color: var(--ds-ink); box-shadow: 0 1px 0 var(--ds-rule2), 0 2px 8px rgba(0,0,0,.06); }
  .xp-h { font: 700 13px/1.3 var(--ds-sans); letter-spacing: .12em; text-transform: uppercase; color: var(--ds-ink3); margin: 18px 0 8px; }
  .xp-nos { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 12px; }
  .xp-no { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font: 600 13px var(--ds-sans);
    background: color-mix(in srgb, var(--u, #3E6FA8) 10%, var(--ds-card)); color: var(--ds-ink); box-shadow: inset 0 0 0 1px var(--ds-rule2); }
  .xp-group { margin: 14px 0 6px; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .xp-group b { font: 700 16px/1.3 var(--ds-head); }
  .xp-group span { font: 13px var(--ds-sans); color: var(--ds-ink3); }
  .xp-task { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px 14px; margin: 0 0 8px; text-align: left; cursor: pointer;
    border-radius: 16px; border: 1px solid var(--ds-rule2); background: var(--ds-card); color: var(--ds-ink); font: inherit; }
  .xp-task:hover { border-color: color-mix(in srgb, var(--u, #3E6FA8) 45%, var(--ds-rule2)); }
  .xp-task:focus-visible { outline: 2px solid var(--ds-sel-rule, var(--u)); outline-offset: 2px; }
  .xp-task-t { flex: 1; min-width: 0; }
  .xp-task-t b { display: block; font: 600 15.5px/1.3 var(--ds-sans); }
  .xp-task-t small { display: block; font: 13px/1.35 var(--ds-sans); color: var(--ds-ink3); margin-top: 2px; }
  .xp-score { font: 700 14px var(--ds-mono); font-variant-numeric: tabular-nums; color: var(--ds-ink2); white-space: nowrap; }
  .xp-score.full { color: var(--ds-ok); }
  .xp-ahead { font: 700 11px var(--ds-sans); letter-spacing: .06em; text-transform: uppercase; color: var(--ds-ink3); background: color-mix(in srgb, var(--ds-ink) 6%, transparent); padding: 3px 7px; border-radius: 999px; }
  .xp-note { font: 13px/1.5 var(--ds-sans); color: var(--ds-ink3); margin: 16px 0 0; }
  /* задание */
  .xp-label { display: inline-flex; gap: 8px; align-items: center; font: 800 12px/1 var(--ds-sans); letter-spacing: .1em; text-transform: uppercase; color: #fff;
    background: #2F4E7A; padding: 6px 10px; border-radius: 8px; }
  .xp-label i { font-style: normal; opacity: .8; font-weight: 600; letter-spacing: .04em; }
  .xp-form { font: 700 12px/1.3 var(--ds-sans); letter-spacing: .12em; text-transform: uppercase; color: var(--ds-ink3); margin: 12px 0 0; }
  .xp-title { font: 700 22px/1.25 var(--ds-head); margin: 4px 0 4px; }
  .xp-how { font: 14px/1.45 var(--ds-sans); color: var(--ds-ink2); margin: 0 0 12px; }
  .xp-prompt p { font: 16px/1.55 var(--ds-sans); margin: 0 0 10px; }
  .xp-fig { margin: 4px 0 14px; padding: 12px; border-radius: 16px; background: var(--ds-card); border: 1px solid var(--ds-rule2); }
  .xp-fig svg { display: block; width: 100%; max-width: 360px; height: auto; margin: 0 auto; }
  .xp-table { width: 100%; border-collapse: collapse; font: 14.5px/1.35 var(--ds-sans); }
  .xp-table caption { caption-side: top; text-align: left; font-weight: 600; padding: 0 0 8px; }
  .xp-table th, .xp-table td { padding: 7px 8px; border-bottom: 1px solid var(--ds-rule2); text-align: left; }
  .xp-table td, .xp-table thead th + th { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .xp-write { position: relative; }
  .xp-write textarea { width: 100%; min-height: 200px; font: 16px/1.5 var(--ds-sans); padding: 12px 52px 12px 14px; resize: vertical; box-sizing: border-box; }
  .xp-write .vi-btn { position: absolute; right: 8px; bottom: 12px; }
  .xp-count { font: 12.5px var(--ds-sans); color: var(--ds-ink3); margin: 4px 0 10px; }
  .xp-crit { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; font: 14.5px/1.45 var(--ds-sans); }
  .xp-crit li { display: grid; grid-template-columns: auto 1fr; gap: 10px; }
  .xp-crit li b { font: 700 13px/1.6 var(--ds-mono); color: var(--ds-ink2); }
  .xp-sample { margin-top: 12px; padding: 12px 14px; border-radius: 16px; background: color-mix(in srgb, var(--ds-ok, #2B8A5E) 8%, var(--ds-card)); border: 1px solid color-mix(in srgb, var(--ds-ok, #2B8A5E) 25%, var(--ds-rule2)); }
  .xp-sample summary { cursor: pointer; font: 700 15px var(--ds-sans); }
  .xp-sample p { font: 15px/1.55 var(--ds-sans); margin: 8px 0 0; }
`;

const LABEL_BG = { ЕГЭ: '#2F4E7A', ОГЭ: '#2E6B4F' };
const unitName = (id) => { const u = UNIT_BY_ID[id]; return u ? `${placeOf(id).place} · ${u.title}` : ''; };
const started = (learn, unitId) => { const u = UNIT_BY_ID[unitId]; return !!u && u.lessons.some((l) => (((learn && learn.lessons) || {})[l.id] || {}).runs > 0); };
const pathOrder = Object.fromEntries(UNITS.map((u, i) => [u.id, i]));

// график ЕГЭ 21: спрос и предложение, одна кривая сдвинута (пунктир) — как на бланке, без чисел
function ShiftGraph({ shift, p = 'P', q = 'Q' }) {
  const curve = shift[0]; const right = shift[1] === '+';
  const d = 40; const off = right ? d : -d;
  // кривые — с запасом от осей: сдвинутая на ±40 не заходит за ось цены и за край
  const D = [[95, 40], [270, 205]]; const S = [[95, 205], [270, 40]];
  const moved = (pts) => pts.map(([x, y]) => [x + off, y]);
  const line = (pts, cls, dash) => <line x1={pts[0][0]} y1={pts[0][1]} x2={pts[1][0]} y2={pts[1][1]} stroke={cls} strokeWidth="3" strokeLinecap="round" strokeDasharray={dash} />;
  const D1 = curve === 'D' ? moved(D) : null; const S1 = curve === 'S' ? moved(S) : null;
  const ink = 'var(--ds-ink)'; const dCol = '#3E6FA8'; const sCol = '#C0563A';
  const lab = (pts, t, col) => <text x={pts[1][0] + 4} y={pts[1][1] + (pts[1][1] > 100 ? -4 : 14)} fill={col} fontSize="15" fontWeight="700" fontFamily="var(--ds-sans)">{t}</text>;
  return (
    <svg viewBox="0 0 340 240" role="img" aria-label={`График: ${curve === 'D' ? 'линия спроса D' : 'линия предложения S'} сдвинута ${right ? 'вправо' : 'влево'} в положение ${curve}1`} data-testid="exam-graph" data-shift={shift}>
      <line x1="40" y1="220" x2="330" y2="220" stroke={ink} strokeWidth="1.6" markerEnd="url(#xp-arr)" />
      <line x1="40" y1="220" x2="40" y2="12" stroke={ink} strokeWidth="1.6" markerEnd="url(#xp-arr)" />
      <defs><marker id="xp-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill={ink} /></marker></defs>
      <text x="18" y="22" fill={ink} fontSize="15" fontWeight="700" fontFamily="var(--ds-sans)">{p}</text>
      <text x="318" y="238" fill={ink} fontSize="15" fontWeight="700" fontFamily="var(--ds-sans)">{q}</text>
      {line(D, dCol)}{lab(D, 'D', dCol)}
      {line(S, sCol)}{lab(S, 'S', sCol)}
      {D1 && <>{line(D1, dCol, '7 6')}{lab(D1, 'D1', dCol)}</>}
      {S1 && <>{line(S1, sCol, '7 6')}{lab(S1, 'S1', sCol)}</>}
      {/* стрелка сдвига — между кривыми, посередине */}
      <line x1={170} y1={curve === 'D' ? 120 : 120} x2={170 + off * 0.8} y2={120} stroke={curve === 'D' ? dCol : sCol} strokeWidth="2" markerEnd="url(#xp-arr2)" />
      <defs><marker id="xp-arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill={curve === 'D' ? dCol : sCol} /></marker></defs>
    </svg>
  );
}
function TableFigure({ table }) {
  return (
    <table className="xp-table" data-testid="exam-table">
      <caption>{table.caption}</caption>
      <thead><tr>{table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row" style={{ fontWeight: 400 }}>{c}</th>))}</tr>)}</tbody>
    </table>
  );
}

// одно письменное задание: условие, ответ (голосом тоже), проверка Инфлей или критерии с образцом
function WriteTask({ t, onBack, onOther }) {
  const form = formOf(t); const max = maxOf(t);
  const [was] = useState(() => loadWrites()[t.id] || null);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(null); // { text, n } — отправленный ответ; n — номер попытки (новая проверка)
  const [ai, setAi] = useState(null);
  const [best, setBest] = useState(was ? was.best : null);
  // Инфля сегодня уже проверила это задание (пункт владельца 29.11, вечер): сверка — самому или другое задание этого номера
  const [used, setUsed] = useState(() => gradedToday(t.id));
  const other = onOther ? EXAM_WRITE.find((x) => x.test === t.test && x.no === t.no && x.id !== t.id && !gradedToday(x.id)) : null;
  useEffect(() => { let live = true; if (!loadAccount()) { setAi(false); return undefined; } askOn().then((v) => { if (live) setAi(!!v); }); return () => { live = false; }; }, []);
  const ready = text.trim().length >= 20;
  const send = () => { if (!ready) return; Audio.play('paper'); const w = text.trim(); setSent((s) => ({ text: w, n: s ? s.n + 1 : 1 })); saveWrite(t.id, { max, text: w }); };
  const again = () => { Audio.play('tick'); setSent(null); };
  return (
    <div data-testid="exam-task" data-id={t.id} data-test={t.test} data-no={t.no}>
      <TopBar back={<IconButton label="Назад, к заданиям экзамена" icon={ArrowLeft} data-nav="back" onClick={onBack} />} title={`${t.test} · задание ${t.no}`} />
      <span className="xp-label" style={{ background: LABEL_BG[t.test] }} data-testid="exam-label">{t.test} · задание {t.no}<i>{max} {plural(max, 'балл', 'балла', 'баллов')}</i></span>
      <div className="xp-form" data-testid="exam-form">{form.title}</div>
      <h2 className="xp-title">{t.title.startsWith('План: ') ? `Тема: ${t.title.slice(6)}` : t.title}</h2>
      <p className="xp-how" data-testid="exam-how">{form.how}{best != null ? ` Ваш лучший результат: ${best} из ${max}.` : ''}</p>
      <div className="xp-prompt" data-testid="exam-prompt">
        {t.prompt.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {t.figure && (t.figure.graph || t.figure.table) && (
        <div className="xp-fig">{t.figure.graph ? <ShiftGraph shift={t.figure.graph} p={t.figure.p} q={t.figure.q} /> : <TableFigure table={t.figure.table} />}</div>
      )}
      {!sent ? (
        <>
          <div className="xp-write">
            <textarea className="ds-field" value={text} maxLength={3000} onChange={(e) => setText(e.target.value)} aria-label="Ваш ответ на задание"
              placeholder={t.no === 24 ? '1. …\n   а) …\n   б) …\n2. …' : 'Ответ по пунктам задания. Можно сказать голосом.'} data-testid="exam-answer" />
            <VoiceButton testid="exam-voice" onText={(ph) => setText((x) => appendSpoken(x, ph).slice(0, 3000))} />
          </div>
          <div className="xp-count">{text.trim().length < 20 ? 'Ещё пару слов — и можно отправлять' : `${text.trim().split(/\s+/).length} ${plural(text.trim().split(/\s+/).length, 'слово', 'слова', 'слов')}`}</div>
          {ai && used && <div className="xp-count" data-testid="exam-used-note">Это задание Инфля сегодня уже проверила — теперь сверьтесь с образцом сами{other ? ' или возьмите другое задание этого номера' : ''}.</div>}
          <Button wide icon={ClipboardCheck} disabled={!ready} onClick={send} data-testid="exam-send">{ai && !used ? 'Отправить на проверку Инфле' : 'Ответить и сверить с образцом'}</Button>
        </>
      ) : (
        <>
          <Card style={{ whiteSpace: 'pre-wrap', font: '15px/1.5 var(--ds-sans)' }} data-testid="exam-sent">{sent.text}</Card>
          {ai && <GradeBox key={sent.n} testid="exam-grade" work={sent.text}
            task={{ id: t.id, prompt: taskText(t), criteria: t.criteria, sample: t.sample, test: t.test, no: String(t.no) }}
            onGrade={(g) => { const r = saveWrite(t.id, { points: g.points, max: g.max, text: sent.text }); setBest(r.best); }}
            onUsed={() => setUsed(true)} />}
          {/* критерии — всегда после ответа: и с проверкой Инфли (видно, за что баллы), и без неё (сверить самому) */}
          <Card style={{ marginTop: 12 }} data-testid="exam-criteria">
            <b style={{ font: '700 15px var(--ds-sans)' }}>Критерии — как на экзамене</b>
            <ul className="xp-crit">{t.criteria.map((c, i) => <li key={i}><b>{c.max} б.</b><span>{c.name}</span></li>)}</ul>
          </Card>
          <details className="xp-sample" open={ai === false || used} data-testid="exam-sample">
            <summary>Образец ответа</summary>
            <p>{t.sample}</p>
          </details>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            {ai && used && other && <Button icon={PenLine} onClick={() => onOther(other.id)} data-testid="exam-other">Другое задание № {t.no}</Button>}
            <Button variant="secondary" icon={RotateCcw} onClick={again} data-testid="exam-again">Написать заново</Button>
            <Button variant="ghost" onClick={onBack}>К заданиям</Button>
          </div>
        </>
      )}
    </div>
  );
}

const PART1 = {
  ЕГЭ: { nos: [5, 6, 7, 9], text: 'Суждения об экономике, соответствие, выбор в ситуации и диаграмма (задание 9). Оценка — как на экзамене: всё верно — 2 балла, одна ошибка — 1.' },
  ОГЭ: { nos: [8, 12], text: 'Один ответ из четырёх и диаграмма опроса (задание 12). Задания — из уроков, которые вы уже прошли.' },
};

export default function ExamPrepView({ learn, onStart, onBack }) {
  const [test, setTest] = useState(() => { try { return localStorage.getItem('ems-exam-test') === 'ОГЭ' ? 'ОГЭ' : 'ЕГЭ'; } catch { return 'ЕГЭ'; } });
  const [open, setOpen] = useState(null);
  const [writes, setWrites] = useState(loadWrites);
  useHistoryLayer(!!open, () => setOpen(null));
  const pick = (v) => { Audio.play('tick'); setTest(v); try { localStorage.setItem('ems-exam-test', v); } catch { /* нет хранилища */ } };
  const drill = useMemo(() => [...new Set(examDrillIds(learn, test))], [learn, test]);
  const drillNos = useMemo(() => [...new Set(drill.map((id) => EXERCISES[id].no).filter(Boolean))].sort((a, b) => a - b), [drill]);
  const tasks = EXAM_WRITE.filter((t) => t.test === test);
  if (open) {
    return (
      <div className="ln-wrap" data-testid="exam-prep">
        <style>{CSS}</style>
        <WriteTask key={open} t={EXAM_WRITE_BY_ID[open]} onBack={() => { Audio.play('paper'); setOpen(null); setWrites(loadWrites()); window.scrollTo(0, 0); }}
          onOther={(id) => { Audio.play('paper'); setOpen(id); window.scrollTo(0, 0); }} />
      </div>
    );
  }
  return (
    <div className="ln-wrap" data-testid="exam-prep">
      <style>{CSS}</style>
      <TopBar back={<IconButton label="Назад, к заданиям" icon={ArrowLeft} data-nav="back" onClick={onBack} />} title="ЕГЭ и ОГЭ" main />
      <div className="ds-sub" style={{ fontSize: 14, margin: '6px 0 6px' }}>Экономический блок экзамена по обществознанию: задания с кратким ответом и письменные — их проверяет Инфля по критериям экзамена.</div>
      <div className="xp-seg" role="group" aria-label="Экзамен">
        {['ЕГЭ', 'ОГЭ'].map((v) => <button key={v} type="button" aria-pressed={test === v} onClick={() => pick(v)} data-testid="exam-test" data-v={v}>{v}</button>)}
      </div>

      <div className="xp-h">Часть 1 · краткий ответ</div>
      <Card data-testid="exam-part1" data-n={drill.length}>
        <div className="ds-sub" style={{ fontSize: 14 }}>{PART1[test].text}</div>
        <div className="xp-nos">{PART1[test].nos.map((n) => <span key={n} className="xp-no" style={{ opacity: drillNos.includes(n) ? 1 : 0.5 }}>№ {n}</span>)}</div>
        <Button wide icon={Play} disabled={!drill.length} data-testid="exam-drill" onClick={() => { Audio.prime(); onStart({ mode: 'exam', test }); }}>
          {drill.length ? `Тренировка: ${Math.min(EXAM_DRILL_MAX, drill.length)} ${plural(Math.min(EXAM_DRILL_MAX, drill.length), 'задание', 'задания', 'заданий')}` : 'Откроется после уроков с заданиями экзамена'}
        </Button>
      </Card>

      <div className="xp-h">Часть 2 · развёрнутый ответ</div>
      {writeNumbers(test).map((no) => {
        const group = tasks.filter((t) => t.no === no).sort((a, b) => pathOrder[a.unitId] - pathOrder[b.unitId]);
        const form = formOf(group[0]);
        return (
          <section key={no} data-testid="exam-group" data-no={no}>
            <div className="xp-group"><b>Задание {no}. {form.title}</b><span>до {form.points} {plural(form.points, 'балла', 'баллов', 'баллов')}</span></div>
            {group.map((t) => {
              const w = writes[t.id]; const max = maxOf(t);
              return (
                <button key={t.id} type="button" className="xp-task" data-testid="exam-write" data-id={t.id} onClick={() => { Audio.play('paper'); setOpen(t.id); window.scrollTo(0, 0); }}>
                  <PenLine size={18} color="var(--ds-ink3)" aria-hidden="true" />
                  <span className="xp-task-t"><b>{t.title}</b><small>{unitName(t.unitId)}</small></span>
                  {!started(learn, t.unitId) && <span className="xp-ahead" title="Тема этого юнита ещё впереди на Пути">тема впереди</span>}
                  <span className={`xp-score${w && w.best === max ? ' full' : ''}`} data-testid="exam-best">{w && w.best != null ? `${w.best}/${max}` : '—'}</span>
                  <ChevronRight size={18} color="var(--ds-ink3)" aria-hidden="true" />
                </button>
              );
            })}
          </section>
        );
      })}
      <p className="xp-note">Задания свои — по образцу экзамена по обществознанию, а не из открытого банка ФИПИ. Баллы ставит нейросеть по критериям: это тренировка, а не оценка эксперта. Без помощника после ответа видны критерии и образец.</p>
    </div>
  );
}
