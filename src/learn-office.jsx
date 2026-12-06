import React, { useEffect, useRef, useState } from 'react';
import { Archive, ArrowRight, BookOpen, BusFront, Calculator, Check, Coins, FileText, Flag, FolderOpen, Landmark, Mail, Stamp } from 'lucide-react';
import { Button } from './ds.jsx';
import { useMedia } from './ds-art-core.jsx';
import { CalcPad } from './calc-pad.jsx';
import { Audio } from './MacroSimulator.jsx';
import { dayOf } from './textbook/learn-state.js';
import { earn, hasClaim } from './learn/rewards.js';
import { officeKey, officeRefund, OFFICE_LIMIT, OFFICE_PAY } from './learn/office.js';
import { checkOfficeReport, officeFile } from './learn/office-files.js';
import { useActivityDraft } from './learn/activity-draft.js';
import './learn-office.css';

const crown = new Intl.NumberFormat('ru-RU');
const money = (amount) => crown.format(amount);
const dateLabel = (day) => day.split('-').reverse().join('.');
const EMBLEMS = { 'ТУ': BusFront, 'ПУ': Mail, 'ГА': Archive, 'УЯ': Landmark };
const TOOLS = [
  ['report', 'Отчёт', FileText],
  ['voucher', 'Выписка', FolderOpen],
  ['register', 'Реестр', BookOpen],
  ['calc', 'Счёт', Calculator],
];
const SIDEBAR_QUERY = '(min-width: 820px)';
const LABELS = { expenses: 'Фактические расходы, кр.', closing: 'Фактический остаток, кр.' };
const cleanAmount = (value) => typeof value === 'string' ? value.slice(0, 20) : '';
function cleanDraft(draft) {
  return {
    serial: typeof draft?.serial === 'string' ? draft.serial : '',
    ids: Array.isArray(draft?.ids) ? [...new Set(draft.ids.filter((id) => /^(purpose|closing|seal|line-[1-6])$/.test(id)))] : [],
    expenses: cleanAmount(draft?.expenses),
    closing: cleanAmount(draft?.closing),
  };
}


function Seal({ specimen }) {
  const Emblem = EMBLEMS[specimen.initials];
  return <span className="office-seal" data-ink={specimen.ink} data-shape={specimen.format} role="img"
    aria-label={`${specimen.label}, печать ${specimen.series}, форма: ${{ round: 'круглая', oval: 'овальная', square: 'квадратная', diamond: 'ромбовая' }[specimen.format]}`}>
    <span aria-hidden="true"><small>ВЕЛЕГРАД</small><Emblem size={21} strokeWidth={1.5} /><b>{specimen.series}</b></span>
  </span>;
}

function Evidence({ file, tool, onUse, destination, onDestination }) {
  const { department, rows } = file;
  return <aside className="office-tools" aria-label="Материалы дела" hidden={tool === 'report'}>
    {tool === 'voucher' && <div className="office-material" key="voucher">
      <header><FolderOpen size={18} aria-hidden="true" /><div><h4>Выписка кассы</h4><span>Счёт {department.account} · {dateLabel(file.day)}</span></div></header>
      <p>Назначение счёта <strong>{department.purpose}</strong></p>
      <p className="office-opening"><span>На начало смены</span><b>{money(file.opening)} кр.</b></p>
      <ol className="office-vouchers" aria-label="Приложенные квитанции">
        {rows.map((row) => <li key={row.id}>
          <div><span className="office-ref">{row.reference}</span><span className={`office-transaction ${row.type}`}>{row.type === 'in' ? 'Приход' : 'Расход'}</span></div>
          <span>{row.evidence}</span><b>{row.quantity} × {money(row.rate)} кр.</b>
        </li>)}
      </ol>
    </div>}
    {tool === 'register' && <div className="office-material" key="register">
      <header><BookOpen size={18} aria-hidden="true" /><div><h4>Реестр печатей</h4><span>{department.title}</span></div></header>
      <div className="office-specimens">
        <figure><Seal specimen={file.printedSeal} /><figcaption>На отчёте</figcaption></figure>
        <figure><Seal specimen={file.seal} /><figcaption>В реестре</figcaption></figure>
      </div>
      <ul className="office-register-list">
        <li><span>Действует</span><b>{file.seal.series}</b></li>
        <li><span>Списана</span><b>{department.oldSeries}</b></li>
      </ul>
      <p>Сверьте ведомство, форму и серию. Если оттиск отличается, отметьте печать на бланке.</p>
    </div>}
    <div className="office-material" hidden={tool !== 'calc'}>
      <header><Calculator size={18} aria-hidden="true" /><div><h4>Счётная машинка</h4><span>Перенос результата в расчёт ревизора</span></div></header>
      <label className="office-destination">Куда перенести
        <select value={destination} onChange={(e) => onDestination(e.target.value)}>
          <option value="expenses">В расходы</option><option value="closing">В остаток</option>
        </select>
      </label>
      <CalcPad onUse={onUse} />
    </div>
  </aside>;
}

function CaseReceipt({ file, decision, onNext, last }) {
  const accepted = decision === 'approve';
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <section className="office-receipt" data-decision={decision} aria-label="Разбор дела">
    <div className="office-imprint" aria-hidden="true"><Stamp size={19} />{accepted ? 'ЗАВЕРЕНО' : 'ВОЗВРАТ'}</div>
    <h4 ref={ref} tabIndex={-1}>{accepted ? 'Отчёт заверен' : 'Отчёт возвращён на исправление'}</h4>
    <p role="status">Решение принято. <b>+{OFFICE_PAY} монеты</b></p>
    <p className="office-reconciliation">{money(file.opening)} + {money(file.income)} − {money(file.expenses)} = <b>{money(file.closing)} кр.</b></p>
    <span className="office-equation-note">Начало смены + поступления − расходы = остаток</span>
    {file.findings.length > 0 ? <ul>{file.findings.map(({ id, explanation }) => <li key={id}>{explanation}</li>)}</ul>
      : <p>Назначение, операции, остаток и оттиск совпали с документами.</p>}
    <Button icon={ArrowRight} type="button" onClick={onNext}>{last ? 'Закрыть смену' : 'Следующее дело'}</Button>
  </section>;
}

function Desk({ file, onSign, decision, onNext, last, draft, onDraft }) {
  const sidebar = useMedia(SIDEBAR_QUERY);
  const [tool, setTool] = useState('report');
  const flags = new Set(draft.ids);
  const { expenses, closing } = draft;
  const amounts = { expenses, closing };
  const [destination, setDestination] = useState('expenses');
  const [feedback, setFeedback] = useState(null);
  const panel = useRef(null);
  const expensesInput = useRef(null);
  const closingInput = useRef(null);
  const submitted = Boolean(decision);
  const shownTool = sidebar && tool === 'report' ? 'voucher' : tool;
  const showReport = sidebar || tool === 'report' || submitted;

  function open(next) {
    if (next === shownTool) return;
    Audio.play('paper');
    setTool(next);
    if (!sidebar) panel.current?.scrollIntoView({ block: 'start' });
  }

  function setAmount(field, value) {
    onDraft({ ...draft, [field]: cleanAmount(String(value)) });
    setFeedback(null);
  }

  function carry(value) {
    setAmount(destination, value);
    setDestination(destination === 'expenses' ? 'closing' : 'expenses');
    if (!sidebar) {
      setTool('report');
      requestAnimationFrame(() => (destination === 'expenses' ? expensesInput : closingInput).current?.focus());
    }
  }

  function sign(e) {
    e.preventDefault();
    if (submitted) return;
    const selected = e.nativeEvent.submitter?.value;
    if (selected !== 'approve' && selected !== 'return') return;
    const result = checkOfficeReport(file, { ...amounts, flags, decision: selected });
    if (!result.ok) {
      Audio.play('down');
      setFeedback(result);
      return;
    }
    if (onSign(selected)) Audio.play('stamp');
  }

  function flag(id, label) {
    const flagged = flags.has(id);
    return <button type="button" className="office-mark" aria-label={`Отметить расхождение: ${label}`}
      aria-pressed={flagged} data-mark={id} disabled={submitted} onClick={() => {
        Audio.play('tick');
        onDraft({ ...draft, ids: flagged ? draft.ids.filter((item) => item !== id) : [...draft.ids, id] });
        setFeedback(null);
      }}><Flag size={17} aria-hidden="true" /></button>;
  }

  return <div className="office-desk" ref={panel}>
    {!submitted && <nav className="office-tools-bar" aria-label="Инструменты ревизора">
      {TOOLS.filter(([id]) => !sidebar || id !== 'report').map(([id, label, Icon]) =>
        <button type="button" key={id} aria-pressed={shownTool === id} onClick={() => open(id)}><Icon size={17} aria-hidden="true" />{label}</button>)}
    </nav>}
    <div className="office-grid" data-submitted={submitted || undefined}>
      <form className="office-paper" aria-label="Кассовый отчёт" onSubmit={sign} hidden={!showReport}>
        <header className="office-paperhead">
          <div className="office-form-meta"><span>Форма {file.department.form}</span><span>№ {file.serial}</span></div>
          <div className="office-paper-title"><Landmark size={27} aria-hidden="true" /><div><h3>Кассовый отчёт</h3><span>{file.department.title}</span></div></div>
          <dl><div><dt>Подразделение</dt><dd>{file.department.office}</dd></div><div><dt>Счёт</dt><dd>{file.department.account}</dd></div><div><dt>Дата</dt><dd>{dateLabel(file.day)}</dd></div></dl>
        </header>
        {!submitted && <p className="office-instruction"><Flag size={13} aria-hidden="true" /> Сверяйте строки с выпиской и ставьте флажки у расхождений.</p>}
        <div className="office-paper-line"><div><span>Назначение счёта</span><strong>{file.printedPurpose}</strong></div>{flag('purpose', 'назначение счёта')}</div>
        <table className="office-journal">
          <caption className="ds-sr">Кассовые операции</caption>
          <thead><tr><th scope="col">Документ и операция</th><th scope="col">Кр.</th><th scope="col"><Flag size={13} aria-label="Отметка" /></th></tr></thead>
          {[['in', 'Поступления'], ['out', 'Расходы']].map(([type, title]) => <tbody key={type}>
            <tr className="office-journal-group"><th colSpan={3} scope="rowgroup">{title}</th></tr>
            {file.rows.filter((row) => row.type === type).map((row) => <tr key={row.id} data-marked={flags.has(row.id) || undefined}>
              <th scope="row"><span>{row.label}</span><small>{row.reference}</small></th>
              <td>{money(row.printed)}</td><td>{flag(row.id, row.label)}</td>
            </tr>)}
          </tbody>)}
        </table>
        <div className="office-paper-line office-closing"><div><span>Остаток на начало смены</span><b>{money(file.opening)} кр.</b></div></div>
        <div className="office-paper-line office-closing"><div><span>Заявленный остаток</span><b>{money(file.printedClosing)} кр.</b></div>{flag('closing', 'заявленный остаток')}</div>
        <div className="office-signature"><div><span>Подписано старшим кассиром</span><b>М.П.</b></div><Seal specimen={file.printedSeal} />{flag('seal', 'печать ведомства')}</div>
        {submitted ? <CaseReceipt file={file} decision={decision} onNext={onNext} last={last} /> :
          <section className="office-calculations" aria-label="Расчёт ревизора">
            <div className="office-calculation-head"><h4>Расчёт ревизора</h4><span><Flag size={14} aria-hidden="true" /> {flags.size}</span></div>
            <div className="office-amounts">
              {[['expenses', expensesInput], ['closing', closingInput]].map(([field, ref]) =>
                <label key={field}>{LABELS[field]}<input ref={ref} value={amounts[field]} inputMode="decimal" autoComplete="off" maxLength={20} required
                  aria-invalid={feedback && !feedback.amounts[field] || undefined} onChange={(e) => setAmount(field, e.target.value)} /></label>)}
            </div>
            <div className="office-actions">
              <Button type="submit" value="approve" icon={Stamp}>Заверить</Button>
              <Button type="submit" value="return" variant="secondary" icon={ArrowRight}>Вернуть</Button>
            </div>
            {feedback && <ul className="office-feedback" role="status">
              {!feedback.amounts.expenses && <li>Сложите суммы по расходным квитанциям из выписки.</li>}
              {!feedback.amounts.closing && <li>Пересчитайте остаток. Начало смены + поступления − расходы.</li>}
              {feedback.missed > 0 && <li>Расхождений без отметки: {feedback.missed}.</li>}
              {feedback.extra > 0 && <li>Лишних отметок: {feedback.extra}.</li>}
              {!feedback.correctDecision && <li>Если в отчёте есть расхождения, отправьте его на исправление.</li>}
            </ul>}
          </section>}
      </form>
      {!submitted && <Evidence file={file} tool={shownTool} onUse={carry} destination={destination} onDestination={setDestination} />}
    </div>
  </div>;
}

function Shift({ learn, update, day }) {
  const files = Array.from({ length: OFFICE_LIMIT }, (_, slot) => ({ slot, ...officeFile(day, slot), credited: hasClaim(learn, officeKey(day, slot)) }));
  const completed = files.filter(({ credited }) => credited).length;
  const refund = officeRefund(learn);
  const [receipt, setReceipt] = useState(null);
  const [draft, setDraft] = useActivityDraft('office', day, cleanDraft);
  const [error, setError] = useState('');
  const active = receipt ? files[receipt.slot] : files.find(({ credited }) => !credited);
  const heading = useRef(null);
  const next = () => { Audio.play('paper'); setDraft(cleanDraft(null)); setReceipt(null); heading.current?.focus(); };

  return <section className="office" data-testid="office">
    <header className="office-hero">
      <div className="office-hero-content">
        <span className="office-dateline"><Landmark size={15} aria-hidden="true" /> Казначейство Велеграда · {dateLabel(day)}</span>
        <h2 ref={heading} tabIndex={-1}>Кабинет ревизора</h2>
        <p>Сверьте кассу, проверьте печать и решите судьбу отчёта.</p>
      </div>
      <div className="office-shift" role="group" aria-label="Ход смены">
        <span>Проверено <b>{completed} / {OFFICE_LIMIT}</b></span>
        <div aria-hidden="true">{files.map(({ slot, credited }) => <i key={slot} data-filled={credited || undefined} />)}</div>
      </div>
    </header>
    {refund > 0 && <p className="office-refund"><Coins size={15} aria-hidden="true" /> За улучшения витрины возвращено {refund} мон.</p>}
    <ol className="office-inbox" aria-label="Входящие дела">
      {files.map(({ slot, department, credited }) => <li key={slot} aria-current={active?.slot === slot ? 'step' : undefined}>
        <span className="office-folder">{credited ? <Check size={18} aria-hidden="true" /> : <FolderOpen size={18} aria-hidden="true" />}</span>
        <div><b>{department.title}</b><small>{credited ? 'Проверено' : active?.slot === slot ? 'На столе' : 'В очереди'}</small></div>
      </li>)}
    </ol>
    {error && <p role="status" className="office-feedback">{error}</p>}
    {active ? <Desk key={active.serial} file={active} decision={receipt?.decision} onNext={next} last={completed === OFFICE_LIMIT}
      draft={draft.serial === active.serial ? draft : cleanDraft(null)}
      onDraft={(fields) => setDraft({ ...fields, serial: active.serial })} onSign={(decision) => {
      if (dayOf(Date.now()) !== day) {
        setError('Начались новые сутки. Откройте сегодняшнюю почту.');
        return false;
      }
      update((state) => earn(state, OFFICE_PAY, officeKey(day, active.slot)), { settle: true });
      setReceipt({ slot: active.slot, decision });
      return true;
    }} /> : <div className="office-finished">
      <Archive size={30} aria-hidden="true" />
      <div><h3>Смена закрыта</h3><p>{completed} дела проверены · {completed * OFFICE_PAY} монет за смену.</p><p>Следующие отчёты поступят завтра.</p></div>
    </div>}
  </section>;
}

export default function Office({ learn, update, now }) {
  const day = dayOf(now);
  return <Shift key={day} learn={learn} update={update} day={day} />;
}
