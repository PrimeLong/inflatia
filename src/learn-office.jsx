import React, { useEffect, useRef, useState } from 'react';
import { Archive, ArrowRight, BookOpen, BusFront, Calculator, Check, Coins, FileText, Flag, FolderOpen, Landmark, Mail, Stamp, Link2, X } from 'lucide-react';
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
const LABELS = { expenses: 'Расходы', closing: 'Остаток кассы' };
const SOURCE = { purpose: 'voucher', seal: 'register', closing: 'calc' };
const MARK = { purpose: 'Назначение счёта', closing: 'Заявленный остаток', seal: 'Печать ведомства' };
const cleanAmount = (value) => typeof value === 'string' ? value.slice(0, 20) : '';
function cleanDraft(draft) {
  return {
    serial: typeof draft?.serial === 'string' ? draft.serial : '',
    ids: Array.isArray(draft?.ids) ? [...new Set(draft.ids.filter((id) => /^(purpose|closing|seal|line-[1-6])$/.test(id)))] : [],
    sealRead: draft?.sealRead === true,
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

function Evidence({ file, tool, onUse, destination, selectDestination, target, onLink }) {
  const { department, rows } = file;
  return <aside className="office-tools" aria-label="Материалы дела" hidden={tool === 'report'}>
    {tool === 'voucher' && <div className="office-material" key="voucher">
      <header><FolderOpen size={18} aria-hidden="true" /><div><h4>Выписка кассы</h4><span>Счёт {department.account} · {dateLabel(file.day)}</span></div></header>
      <p>Назначение счёта <strong>{department.purpose}</strong></p>
      {target && <button className="office-source" type="button" data-source="purpose" onClick={() => onLink('purpose')}><Link2 size={15} /> Сопоставить назначение</button>}
      <p className="office-opening"><span>На начало смены</span><b>{money(file.opening)} кр.</b></p>
      <ol className="office-vouchers" aria-label="Приложенные квитанции">
        {[...rows].reverse().map((row) => <li key={row.id}>
          <div><span className="office-ref">{row.reference}</span><span className={`office-transaction ${row.type}`}>{row.type === 'in' ? 'Приход' : 'Расход'}</span></div>
          <span>{row.evidence}</span><b>{row.quantity} × {money(row.rate)} кр.</b>
          {target && <button className="office-source" data-source={row.id} type="button" onClick={() => onLink(row.id)}><Link2 size={14} /> Сопоставить {row.reference}</button>}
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
      {target && <button className="office-source" data-source="seal" type="button" onClick={() => onLink('seal')}><Link2 size={15} /> Сопоставить оттиски</button>}
    </div>}
    <div className="office-material" hidden={tool !== 'calc'}>
      <header><Calculator size={18} aria-hidden="true" /><div><h4>Счётная машинка</h4><span>Перенос результата в расчёт ревизора</span></div></header>
      <div className="office-destination" role="group" aria-label="Строка счётной ленты">
        {Object.entries(LABELS).map(([key, label]) => <button key={key} type="button" aria-pressed={destination === key} onClick={() => selectDestination(key)}>{label}</button>)}
      </div>
      <p>{destination === 'expenses' ? 'Сложите расходы по квитанциям.' : 'Остаток = деньги на начало смены + поступления − расходы.'}</p>
      <CalcPad onUse={onUse} useLabel="На счётную ленту" />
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
  const [target, setTarget] = useState(null);
  const [linked, setLinked] = useState(false);
  const [notice, setNotice] = useState('');
  const [stamp, setStamp] = useState(null);
  const panel = useRef(null);
  const workbar = useRef(null);
  const settleRef = useRef(null);
  const stampSpot = useRef(null);
  const submitted = Boolean(decision);
  const shownTool = sidebar && tool === 'report' ? 'voucher' : tool;
  const showReport = sidebar || tool === 'report' || submitted;

  function open(next) {
    if (next === shownTool) return;
    Audio.play('paper');
    setTool(next);
    if (!sidebar) panel.current?.scrollIntoView({ block: 'start' });
  }

  const labelOf = (id) => MARK[id] || file.rows.find((row) => row.id === id)?.label;
  const sourceOf = (id) => SOURCE[id] || 'voucher';
  const selectedRow = file.rows.find(({ id }) => id === target);
  const comparison = target === 'purpose' ? [file.printedPurpose, file.department.purpose]
    : target === 'closing' ? [`${money(file.printedClosing)} кр.`, `${closing} кр.`]
    : selectedRow ? [`${money(selectedRow.printed)} кр.`, `${selectedRow.quantity} × ${money(selectedRow.rate)} кр.`] : null;

  function carry(value) {
    onDraft({ ...draft, [destination]: cleanAmount(String(value)) });
    setFeedback(null);
    if (destination === 'closing' && target === 'closing') {
      setLinked(true);
      setNotice('');
    } else {
      setNotice(`На ленте: ${LABELS[destination].toLowerCase()} · ${value} кр.`);
    }
  }

  function arm(decision) {
    Audio.play('paper');
    setStamp(decision);
    setTarget(null);
    setLinked(false);
    setNotice('');
    setFeedback(null);
    requestAnimationFrame(() => stampSpot.current?.focus());
  }

  function sign() {
    if (submitted || !stamp) return;
    const result = checkOfficeReport(file, { ...amounts, flags, decision: stamp });
    if (!result.ok || !draft.sealRead) {
      Audio.play('down');
      setFeedback({ ...result, sealRead: draft.sealRead });
      requestAnimationFrame(() => settleRef.current?.focus());
      return;
    }
    if (onSign(stamp)) Audio.play('stamp');
  }

  function inspect(id) {
    Audio.play('paper');
    setTarget(id);
    setLinked(id === 'closing' && Boolean(closing));
    setStamp(null);
    setNotice('');
    setTool(sourceOf(id));
    if (id === 'closing') setDestination('closing');
    workbar.current?.scrollIntoView({ block: 'start' });
  }

  function link(id) {
    if (id !== target) {
      Audio.play('down');
      setNotice('Это другой документ. Сверьте номер или реквизиты выбранной строки.');
      return;
    }
    Audio.play('tick');
    setLinked(true);
    setNotice('');
  }

  function record(mismatch) {
    const ids = draft.ids.filter((id) => id !== target);
    onDraft({ ...draft, ids: mismatch ? [...ids, target] : ids, sealRead: draft.sealRead || target === 'seal' });
    Audio.play(mismatch ? 'tick' : 'paper');
    setNotice(mismatch ? 'Расхождение прикреплено к делу.' : 'Сверка записана.');
    setTarget(null);
    setLinked(false);
    setTool('report');
    setFeedback(null);
  }

  function flag(id, label) {
    return <button type="button" className="office-mark" aria-label={`Сверить: ${label}`}
      aria-pressed={target === id} data-find={flags.has(id) || undefined} data-mark={id} disabled={submitted}
      onClick={() => inspect(id)}>{flags.has(id) ? <Flag size={16} aria-hidden="true" /> : <Link2 size={17} aria-hidden="true" />}</button>;
  }

  return <div className="office-desk" ref={panel}>
    {!submitted && <div className="office-console" ref={workbar}>
      <nav className="office-tools-bar" aria-label="Инструменты ревизора">
        {TOOLS.filter(([id]) => !sidebar || id !== 'report').map(([id, label, Icon]) =>
          <button type="button" key={id} aria-pressed={shownTool === id} onClick={() => open(id)}><Icon size={17} aria-hidden="true" />{label}</button>)}
      </nav>
      {(target || notice) && <div className="office-case-note">
        {target && <div><Link2 size={16} aria-hidden="true" /><span><b>{labelOf(target)}</b><small>{linked ? 'Улика сопоставлена. Суммы или реквизиты совпали?' : target === 'closing' ? 'Пересчитайте кассу и перенесите число на ленту.' : 'Найдите соответствующий документ.'}</small></span>
          <button type="button" aria-label="Закрыть сверку" onClick={() => { setTarget(null); setLinked(false); setNotice(''); }}><X size={16} /></button></div>}
        {notice && <p role="status">{notice}</p>}
        {linked && comparison && <dl className="office-comparison">
          <div><dt>В отчёте</dt><dd>{comparison[0]}</dd></div>
          <div><dt>{target === 'closing' ? 'На ленте' : 'В выписке'}</dt><dd>{comparison[1]}</dd></div>
        </dl>}
        {target && linked && <div className="office-link-result">
          <button type="button" onClick={() => record(false)}>Совпадает</button>
          <button type="button" onClick={() => record(true)}>Есть расхождение</button>
        </div>}
      </div>}
    </div>}
    <div className="office-grid" data-submitted={submitted || undefined}>
      <article className="office-paper" aria-label="Кассовый отчёт" hidden={!showReport}>
        <header className="office-paperhead">
          <div className="office-form-meta"><span>Форма {file.department.form}</span><span>№ {file.serial}</span></div>
          <div className="office-paper-title"><Landmark size={27} aria-hidden="true" /><div><h3>Кассовый отчёт</h3><span>{file.department.title}</span></div></div>
          <dl><div><dt>Подразделение</dt><dd>{file.department.office}</dd></div><div><dt>Счёт</dt><dd>{file.department.account}</dd></div><div><dt>Дата</dt><dd>{dateLabel(file.day)}</dd></div></dl>
        </header>
        {!submitted && <p className="office-instruction"><Flag size={13} aria-hidden="true" /> Нажмите на значок рядом со строкой, чтобы найти её пару.</p>}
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
        {!submitted && stamp && <button ref={stampSpot} type="button" className="office-press" data-stamp={stamp} onClick={sign}>
          <Stamp size={21} aria-hidden="true" /><span>Поставить штамп <b>{stamp === 'approve' ? '«Заверено»' : '«Возврат»'}</b></span>
        </button>}
        {submitted ? <CaseReceipt file={file} decision={decision} onNext={onNext} last={last} /> :
          <section className="office-calculations" aria-label="Расчёт ревизора">
            <div className="office-calculation-head"><h4>Расчёт ревизора</h4><span><Flag size={14} aria-hidden="true" /> {flags.size}</span></div>
            <div className="office-amounts" role="group" aria-label="Счётная лента">
              {Object.entries(LABELS).map(([field, label]) =>
                <button key={field} type="button" data-tape={field} onClick={() => {
                  setDestination(field); open('calc'); workbar.current?.scrollIntoView({ block: 'start' });
                }}><span>{label}</span><strong>{amounts[field] ? `${amounts[field]} кр.` : '—'}</strong></button>)}
            </div>
            <div className="office-actions" role="group" aria-label="Штампы ревизора">
              <button type="button" data-stamp="approve" aria-pressed={stamp === 'approve'} onClick={() => arm('approve')}>
                <Stamp size={22} aria-hidden="true" /> Заверить
              </button>
              <button type="button" data-stamp="return" aria-pressed={stamp === 'return'} onClick={() => arm('return')}>
                <Stamp size={22} aria-hidden="true" /> Вернуть
              </button>
            </div>

            {feedback && <ul className="office-feedback" tabIndex={-1} ref={settleRef} role="status">
              {!feedback.sealRead && <li>Сопоставьте печать с образцом в реестре.</li>}
              {!feedback.amounts.expenses && <li>Сложите суммы по расходным квитанциям из выписки.</li>}
              {!feedback.amounts.closing && <li>Пересчитайте остаток. Начало смены + поступления − расходы.</li>}
              {feedback.missed > 0 && <li>Расхождений без отметки: {feedback.missed}.</li>}
              {feedback.extra > 0 && <li>Лишних отметок: {feedback.extra}.</li>}
              {!feedback.correctDecision && <li>Выбранный штамп не подходит к этому отчёту.</li>}
            </ul>}
          </section>}
      </article>
      {!submitted && <Evidence file={file} tool={shownTool} onUse={carry} destination={destination} selectDestination={setDestination} target={target && sourceOf(target) === shownTool ? target : null} onLink={link} />}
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
  const [opened, setOpened] = useState(() => files.find(({ serial, credited }) => serial === draft.serial && !credited)?.slot ?? null);
  const active = receipt ? files[receipt.slot] : files.find(({ slot, credited }) => slot === opened && !credited);
  const heading = useRef(null);
  const next = () => { Audio.play('paper'); setDraft(cleanDraft(null)); setOpened(null); setReceipt(null); heading.current?.focus(); };
  const openCase = (slot) => {
    if (active) return;
    Audio.play('paper');
    setOpened(slot);
    setDraft({ ...cleanDraft(null), serial: files[slot].serial });
    requestAnimationFrame(() => document.getElementById('office-active-case')?.focus());
  };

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
      {files.map(({ slot, department, serial, credited }) => <li key={slot} aria-current={active?.slot === slot ? 'step' : undefined}>
        <button type="button" disabled={credited || Boolean(active)} aria-pressed={active?.slot === slot} onClick={() => openCase(slot)}>
          <span className="office-folder">{credited ? <Check size={18} aria-hidden="true" /> : <FolderOpen size={18} aria-hidden="true" />}</span>
          <span><b>{department.title}</b><small>{credited ? 'В архиве' : active?.slot === slot ? 'На столе' : `Дело ${serial}`}</small></span>
        </button>
      </li>)}
    </ol>
    {error && <p role="status" className="office-feedback">{error}</p>}
    {active ? <div id="office-active-case" tabIndex={-1} aria-label="Открытое дело"><Desk key={active.serial} file={active} decision={receipt?.decision} onNext={next} last={completed === OFFICE_LIMIT}
      draft={draft.serial === active.serial ? draft : cleanDraft(null)}
      onDraft={(fields) => setDraft({ ...fields, serial: active.serial })} onSign={(decision) => {
      if (dayOf(Date.now()) !== day) {
        setError('Начались новые сутки. Откройте сегодняшнюю почту.');
        return false;
      }
      update((state) => earn(state, OFFICE_PAY, officeKey(day, active.slot)), { settle: true });
      setReceipt({ slot: active.slot, decision });
      return true;
    }} /></div> : completed === OFFICE_LIMIT ? <div className="office-finished">
      <Archive size={30} aria-hidden="true" />
      <div><h3>Смена закрыта</h3><p>{completed} дела проверены · {completed * OFFICE_PAY} монет за смену.</p><p>Следующие отчёты поступят завтра.</p></div>
    </div> : <section className="office-empty" aria-label="Рабочий стол">
      <div className="office-envelope" aria-hidden="true"><Mail size={39} strokeWidth={1.25} /></div>
      <h3>Почта на смену</h3><p>Возьмите папку. На столе появятся отчёт и документы для сверки.</p>
      <Button type="button" icon={FolderOpen} onClick={() => openCase(files.find(({ credited }) => !credited).slot)}>Открыть дело</Button>
    </section>}
  </section>;
}

export default function Office({ learn, update, now }) {
  const day = dayOf(now);
  return <Shift key={day} learn={learn} update={update} day={day} />;
}
