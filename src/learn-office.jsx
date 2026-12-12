import React, { useEffect, useRef, useState } from 'react';
import { Archive, ArrowRight, BookOpen, BusFront, Calculator, Check, Coins, FileText, FolderOpen, Landmark, Mail, Paperclip, Radio, RotateCcw, Stamp, X } from 'lucide-react';
import { Button } from './ds.jsx';
import { CalcPad } from './calc-pad.jsx';
import { Audio } from './MacroSimulator.jsx';
import { dayOf } from './textbook/learn-state.js';
import { earn, hasClaim } from './learn/rewards.js';
import { officeKey, officeRefund, OFFICE_LIMIT, OFFICE_PAY } from './learn/office.js';
import { officeFile } from './learn/office-files.js';
import { investigation, judgeInvestigation, ORDERS, QUESTIONS } from './learn/office-investigation.js';
import { useActivityDraft } from './learn/activity-draft.js';
import './learn-office.css';

const crown = new Intl.NumberFormat('ru-RU');
const money = (amount) => crown.format(amount);
const dateLabel = (day) => day.split('-').reverse().join('.');
const EMBLEMS = { 'ТУ': BusFront, 'ПУ': Mail, 'ГА': Archive, 'УЯ': Landmark };
const TOOLS = [
  ['call', 'Связь', Radio],
  ['report', 'Отчёт', FileText],
  ['voucher', 'Выписка', FolderOpen],
  ['register', 'Реестр', BookOpen],
  ['calc', 'Расчёт', Calculator],
];
const isProof = (id) => /^(permit|tape|registry|voucher-[1-6])$/.test(id);
const isQuestion = (id) => Number.isInteger(id) && id >= 0 && id < QUESTIONS.length;

function cleanDraft(draft) {
  const closing = typeof draft?.closing === 'string' ? draft.closing.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.').slice(0, 20) : '';
  return {
    serial: typeof draft?.serial === 'string' ? draft.serial : '',
    pins: Array.isArray(draft?.pins) ? [...new Set(draft.pins.filter(isProof))].slice(0, 3) : [],
    heard: Array.isArray(draft?.heard) ? [...new Set(draft.heard.filter(isQuestion))] : [],
    closing: /^-?\d+(?:\.\d+)?$/.test(closing) ? closing : '',
    rejected: ORDERS.some(({ id }) => id === draft?.rejected) ? draft.rejected : null,
    retried: draft?.retried === true,
  };
}

function Seal({ specimen }) {
  const Emblem = EMBLEMS[specimen.initials];
  const shape = { round: 'круглая', oval: 'овальная', square: 'квадратная', diamond: 'ромбовая' }[specimen.format];
  return <span className="office-seal" data-ink={specimen.ink} data-shape={specimen.format} role="img"
    aria-label={`${specimen.label}, печать ${specimen.series}, форма ${shape}`}>
    <span aria-hidden="true"><small>ВЕЛЕГРАД</small><Emblem size={21} strokeWidth={1.5} /><b>{specimen.series}</b></span>
  </span>;
}

function CashReport({ file }) {
  return <article className="office-paper" aria-label="Кассовый отчёт">
    <header className="office-paperhead">
      <div className="office-form-meta"><span>Форма {file.department.form}</span><span>№ {file.serial}</span></div>
      <div className="office-paper-title"><Landmark size={27} aria-hidden="true" /><div><h4>Кассовый отчёт</h4><span>{file.department.title}</span></div></div>
      <dl><div><dt>Подразделение</dt><dd>{file.department.office}</dd></div><div><dt>Счёт</dt><dd>{file.department.account}</dd></div><div><dt>Дата</dt><dd>{dateLabel(file.day)}</dd></div></dl>
    </header>
    <div className="office-paper-line"><div><span>Назначение счёта</span><strong>{file.printedPurpose}</strong></div></div>
    <table className="office-journal">
      <caption className="ds-sr">Кассовые операции</caption>
      <thead><tr><th scope="col">Документ и операция</th><th scope="col">Кр.</th></tr></thead>
      {[['in', 'Поступления'], ['out', 'Расходы']].map(([type, title]) => <tbody key={type}>
        <tr className="office-journal-group"><th colSpan={2} scope="rowgroup">{title}</th></tr>
        {file.rows.filter((row) => row.type === type).map((row) => <tr key={row.id}>
          <th scope="row">{row.label}<small>{row.reference}</small></th><td>{money(row.printed)}</td>
        </tr>)}
      </tbody>)}
    </table>
    <div className="office-paper-line office-closing"><div><span>На начало смены</span><b>{money(file.opening)} кр.</b></div></div>
    <div className="office-paper-line office-closing"><div><span>Заявленный остаток</span><b>{money(file.printedClosing)} кр.</b></div></div>
    <div className="office-signature"><div><span>Подписано старшим кассиром</span><b>М.П.</b></div><Seal specimen={file.printedSeal} /></div>
  </article>;
}

function Witness({ story, heard, onAsk }) {
  const [question, setQuestion] = useState(heard.at(-1) ?? null);
  return <section className="office-radio" aria-label="Связь со свидетелем">
    <header><span className="office-receiver"><Radio size={27} aria-hidden="true" /></span><div><span>Прямая линия</span><h4>{story.name} <small>{story.role}</small></h4></div><i aria-hidden="true" /></header>
    <div className="office-dialogue" aria-live="polite">
      <div key={question}>{question === null ? 'Я ещё на месте. Что вам рассказать?' : story.reply[question]}</div>
    </div>
    <div className="office-questions" aria-label="Вопросы свидетелю" role="group">
      {QUESTIONS.map((label, id) => <button key={id} type="button" aria-pressed={id === question} onClick={() => { setQuestion(id); onAsk(id); }}>
        {heard.includes(id) ? <Check size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}{label}
      </button>)}
    </div>
  </section>;
}

function Materials({ file, tab, draft, pin, carry }) {
  const { department, rows } = file;
  if (tab === 'report') return <CashReport file={file} />;
  if (tab === 'voucher') return <section className="office-material" aria-label="Выписка и квитанции">
    <header><FolderOpen size={18} aria-hidden="true" /><div><h4>Выписка кассы</h4><span>Счёт {department.account} · Начало смены {money(file.opening)} кр.</span></div></header>
    <div className="office-permit"><div><span>Назначение по договору</span><b>{department.purpose}</b><small>В отчёте: {file.printedPurpose}</small></div>{pin('permit')}</div>
    <ol className="office-vouchers" aria-label="Приложенные квитанции">
      {rows.map((row, index) => <li key={row.id}>
        <div><span className="office-ref">{row.reference}</span><span className={`office-transaction ${row.type}`}>{row.type === 'in' ? 'Приход' : 'Расход'}</span></div>
        <span>{row.evidence}</span><b>{row.quantity} × {money(row.rate)} кр.</b><small>В отчёте: {money(row.printed)} кр.</small>{pin(`voucher-${index + 1}`)}
      </li>)}
    </ol>
  </section>;
  if (tab === 'register') return <section className="office-material" aria-label="Реестр печатей">
    <header><BookOpen size={18} aria-hidden="true" /><div><h4>Реестр печатей</h4><span>{department.title}</span></div></header>
    <div className="office-specimens">
      <figure><Seal specimen={file.printedSeal} /><figcaption>На отчёте</figcaption></figure>
      <figure><Seal specimen={file.seal} /><figcaption>Действующий образец</figcaption></figure>
    </div>
    <ul className="office-register-list">
      <li><span>Действует</span><b>{file.seal.series}</b></li>
      <li><span>Списана</span><b>{department.oldSeries}</b></li>
    </ul>
    <p>С этой печатью ведомство распоряжается деньгами. При несовпадении серии или формы платёж приостанавливают до проверки оригиналов.</p>
    <footer>{pin('registry')}</footer>
  </section>;
  return <section className="office-material" aria-label="Счётная машинка">
    <header><Calculator size={18} aria-hidden="true" /><div><h4>Счётная машинка</h4><span>Начало смены + поступления − расходы</span></div></header>
    <CalcPad onUse={carry} useLabel="Записать остаток" />
    <div className="office-tape">
      <span>На ленте</span><strong aria-live="polite">{draft.closing ? money(Number(draft.closing)) + ' кр.' : '—'}</strong>
      <span>В отчёте</span><strong>{money(file.printedClosing)} кр.</strong>
    </div>
    <footer>{pin('tape', !draft.closing)}</footer>
  </section>;
}

function Outcome({ file, order, result, last, onNext, onRetry }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <section className="office-receipt" data-decision={order.id} aria-label="Последствие распоряжения">
    <div className="office-imprint" aria-hidden="true"><Stamp size={19} />{order.imprint}</div>
    <h4 ref={heading} tabIndex={-1}>{result.ok ? 'Распоряжение исполнено' : 'Распоряжение отозвано'}</h4>
    <p>{result.message}</p>
    {result.ok ? <>
      <p><b>+{OFFICE_PAY} монеты</b></p>
      <details><summary>Разбор дела</summary>
        <p className="office-reconciliation">{money(file.opening)} + {money(file.income)} − {money(file.expenses)} = <b>{money(file.closing)} кр.</b></p>
        {file.findings.length > 0 ? <ul>{file.findings.map(({ id, explanation }) => <li key={id}>{explanation}</li>)}</ul>
          : <p>Операции, остаток и оттиск совпали с документами.</p>}
      </details>
      <Button icon={ArrowRight} type="button" onClick={onNext}>{last ? 'Закрыть смену' : 'Следующее дело'}</Button>
    </> : <Button icon={RotateCcw} type="button" onClick={onRetry}>Вернуться к делу</Button>}
  </section>;
}

function Desk({ file, onSign, decision, onNext, last, draft, onDraft }) {
  const [tab, setTab] = useState('call');
  const [compare, setCompare] = useState(false);
  const [marks,setMarks] = useState([]);
  const [reference,setReference] = useState(false);
  const [armed, setArmed] = useState(null);
  const [notice, setNotice] = useState('');
  const story = investigation(file);
  const scene = useRef(null);
  const orderPanel = useRef(null);
  const signed = decision || draft.rejected;
  const activeOrder = ORDERS.find(({ id }) => id === signed);
  const result = signed ? judgeInvestigation(file, { order: signed, ...draft }) : null;
  const proofLabels = {
    permit: 'Назначение по договору', registry: 'Сверка оттисков', tape: 'Остаток на ленте',
    ...Object.fromEntries(file.rows.map((row, index) => [`voucher-${index + 1}`, row.reference])),
  };
  const open = (next) => {
    setTab(next);
    setNotice('');
    Audio.play('paper');
  };

  function toggle(id) {
    const pinned = draft.pins.includes(id);
    if (!pinned && draft.pins.length === 3) {
      setNotice('В распоряжении три места. Снимите лишнее приложение.');
      return;
    }
    setNotice('');
    setArmed(null);
    Audio.play(pinned ? 'paper' : 'tick');
    onDraft({ ...draft, pins: pinned ? draft.pins.filter((key) => key !== id) : [...draft.pins, id] });
  }

  function pin(id, disabled = false) {
    const pressed = draft.pins.includes(id);
    const Icon = pressed ? Check : Paperclip;
    return <button type="button" className="office-pin" disabled={disabled} aria-label={`Приложить: ${proofLabels[id]}`}
      aria-pressed={pressed} onClick={() => toggle(id)}><Icon size={15} aria-hidden="true" />{pressed ? 'Приложено' : 'Приложить'}</button>;
  }

  function stamp() {
    if (!armed || !draft.pins.length || signed) return;
    const verdict = judgeInvestigation(file, { ...draft, order: armed.id });
    if (verdict.ok && !onSign(armed.id)) return;
    if (!verdict.ok) onDraft({ ...draft, rejected: armed.id });
    Audio.play('stamp');
  }

  return <div className="office-desk">
    <header className="office-dispatch">
      <div><span><Radio size={14} aria-hidden="true" /> Дежурная сводка · № {file.serial}</span>
        <h3>{story.title}</h3><p>{story.lead}</p></div>
      <span className="office-dispatch-emblem" aria-hidden="true"><Landmark size={38} strokeWidth={1.35} /></span>
    </header>
    {activeOrder ? <Outcome file={file} order={activeOrder} result={result} last={last} onNext={onNext} onRetry={() => {
      setArmed(null);
      onDraft({ ...draft, rejected: null, retried: true });
      requestAnimationFrame(() => scene.current?.focus());
    }} /> : <>
      <nav className="office-tools-bar" aria-label="Материалы дела">
        {TOOLS.map(([id, label, Icon]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => open(id)}><Icon size={16} aria-hidden="true" />{label}</button>)}
      </nav>
      <div className="audit-rail">
        <button type="button" aria-pressed={compare} onClick={()=>{if(tab==='report') open('voucher'); setCompare(!compare);}}>Сверить с отчётом</button>
        <button type="button" aria-expanded={reference} onClick={()=>setReference(!reference)}>Инструкция № 4</button>
        <span>Пометки · {marks.length}</span>
      </div>
      {reference && <aside className="audit-manual">Сверьте назначение платежа с договором и каждую сумму с произведением количества на ставку. Проверьте печать по реестру. Остаток равен начальной сумме плюс поступления за вычетом расходов. Приложите подтверждающие документы и заверьте решение.</aside>}
      <div className="office-grid" ref={scene} tabIndex={-1}>
        <div className="audit-stack">
        {compare && tab !== 'report' && <aside className="audit-copy">
          <CashReport file={file} />
          <p>Отметьте строки для проверки</p>
          {file.rows.map((row,i)=><button type="button" key={i} aria-pressed={marks.includes(i)} onClick={()=>{
            Audio.play('tick');setMarks(old=>old.includes(i)?old.filter(x=>x!==i):[...old,i]);
          }}>{row.reference} · {money(row.printed)} кр.</button>)}
        </aside>}
        <div className="office-scene" key={tab}>
          {tab === 'call' ? <Witness story={story} heard={draft.heard} onAsk={(id) => {
            Audio.play('tick');
            onDraft({ ...draft, heard: [...draft.heard.filter((item) => item !== id), id] });
          }} /> : <Materials file={file} tab={tab} draft={draft} pin={pin} carry={(closing) => {
            setArmed(null);
            onDraft({ ...draft, closing: closing.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.') });
          }} />}
        </div>
        </div>
        <button type="button" className="office-order-jump" onClick={() => orderPanel.current?.focus()}>
          <Paperclip size={17} aria-hidden="true" /> К распоряжению · {draft.pins.length}
        </button>
        <aside className="office-order" ref={orderPanel} tabIndex={-1} aria-label="Платёжное распоряжение">
          <div className="office-form-meta"><span>Казначейство</span><span>№ {file.serial}</span></div>
          <h4>Распоряжение</h4>
          <p>Приложите документы, на которых держится ваше решение.</p>
          <ul className="office-pins" aria-label="Приложения">
            {draft.pins.length ? draft.pins.map((id) => <li key={id}><Paperclip size={15} aria-hidden="true" />
              <b>{proofLabels[id]}</b><button type="button" onClick={() => toggle(id)} aria-label={`Снять: ${proofLabels[id]}`}><X size={16} aria-hidden="true" /></button>
            </li>) : <li className="office-no-pins">Пока без приложений</li>}
          </ul>
          {notice && <p role="status">{notice}</p>}
          {draft.retried && <p className="office-lead"><b>Записка с линии</b> {story.clue}</p>}
          <div className="office-orders" role="group" aria-label="Выбрать распоряжение">
            {ORDERS.map((order) => <button key={order.id} type="button" data-stamp={order.id} aria-pressed={armed?.id === order.id}
              onClick={() => { Audio.play('paper'); setArmed(order); }}><Stamp size={17} aria-hidden="true" /><span><b>{order.label}</b><small>{order.note}</small></span></button>)}
          </div>
          {armed && <button type="button" className="office-press" data-stamp={armed.id}
            disabled={!draft.pins.length} onClick={stamp}><Stamp size={19} aria-hidden="true" /> Поставить штамп «{armed.imprint}»</button>}
        </aside>
      </div>
    </>}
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
        <p>Четыре дела. Вам решать, какие деньги сегодня уйдут из казначейства.</p>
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
          <span><b>{department.title}</b><small>{credited ? 'В архиве' : active?.slot === slot ? 'На столе' : `№ ${serial}`}</small></span>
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
      <h3>Почта на смену</h3><p>Возьмите папку. Выслушайте свидетеля, проверьте документы и отдайте распоряжение о платеже.</p>
      <Button type="button" icon={FolderOpen} onClick={() => openCase(files.find(({ credited }) => !credited).slot)}>Открыть дело</Button>
    </section>}
  </section>;
}

export default function Office({ learn, update, now }) {
  const day = dayOf(now);
  return <Shift key={day} learn={learn} update={update} day={day} />;
}
