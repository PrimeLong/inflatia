import React, { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Calculator, Check, ClipboardList, Coins, Landmark, Stamp } from 'lucide-react';
import { Button, Card } from './ds.jsx';
import { useWide } from './ds-art-core.jsx';
import { CalcPad } from './calc-pad.jsx';
import { dayOf } from './textbook/learn-state.js';
import { earn, hasClaim } from './learn/rewards.js';
import { officeKey, officeFile, officeRefund, OFFICE_LIMIT, OFFICE_PAY } from './learn/office.js';
import './learn-office.css';

const marks = [['Назначение', 1], ['Остаток', 2], ['Печать', 4]];

function Seal({ code }) {
  return <span className="office-seal"><Landmark size={17} aria-hidden="true" /><b>{code}</b></span>;
}

function Desk({ file, onSign, receipt, onNext }) {
  const wide = useWide();
  const [flags, setFlags] = useState(0);
  const [amount, setAmount] = useState('');
  const [checked, setChecked] = useState(false);
  const submitted = receipt?.serial === file.serial;
  const invalidAmount = !amount.trim() || Number(amount.trim().replace(',', '.')) !== file.total;
  const wrongMarks = (flags ^ file.faults) !== 0;
  const next = useRef(null);
  useEffect(() => { if (submitted) next.current?.focus({ preventScroll: true }); }, [submitted]);

  function changeAmount(value) { setAmount(String(value)); setChecked(false); }
  function sign(e) {
    e.preventDefault();
    setChecked(true);
    if (!invalidAmount && !wrongMarks && !submitted) onSign(file.serial);
  }

  function mark(label, bit, value) {
    const flagged = Boolean(flags & bit);
    return <button type="button" className="office-mark" aria-pressed={flagged} data-mark={bit} disabled={submitted}
      onClick={() => { setFlags((old) => old ^ bit); setChecked(false); }}>
      <span>{label}</span><strong>{value}</strong>
      <small>{flagged ? 'Отмечено' : 'Отметить'}</small>
    </button>;
  }

  return <div className="office-grid">
    <form className="office-paper" onSubmit={sign}>
      <header><span>Финансовая сводка</span><small>Входящий № {file.serial}</small><h3>{file.issuer}</h3></header>
      <p>За смену оформлено <b>{file.quantity} {file.units}</b>.</p>
      {mark('Назначение', 1, file.printedPurpose)}
      <dl>
        <div><dt>Тариф за единицу</dt><dd>{file.rate} кр.</dd></div>
        <div><dt>Расходы смены</dt><dd>{file.cost} кр.</dd></div>
      </dl>
      {mark('Остаток', 2, `${file.printedTotal} кр.`)}
      {mark('Печать', 4, <Seal code={file.printedSeal} />)}
      <div className="office-result">
        <label className="ds-label">Фактический остаток, кр.<input className="ds-field" inputMode="decimal" required value={amount}
          disabled={submitted} aria-invalid={checked && invalidAmount || undefined} onChange={(e) => changeAmount(e.target.value)} /></label>
        {!submitted && <Button icon={Stamp} type="submit" wide>{flags ? 'Вернуть на исправление' : 'Заверить отчёт'}</Button>}
        {!submitted && checked && <p role="status" className="office-feedback">
          {invalidAmount ? 'Пересчитайте остаток: количество × тариф − расходы.' :
            `Остаток верный. Ещё раз сверьте: ${marks.filter(([, bit]) => (flags ^ file.faults) & bit).map(([name]) => name.toLowerCase()).join(', ')}.`}
        </p>}
        {submitted && <div className="office-accepted" role="status"><BadgeCheck aria-hidden="true" size={25} />
          <div><strong>{flags ? 'Возвращён на исправление' : 'Отчёт заверен'}</strong>
            <p>{file.quantity} × {file.rate} − {file.cost} = {file.total} кр. · +{OFFICE_PAY} монеты</p></div>
        </div>}
        {submitted && <button ref={next} type="button" className="ds-btn ds-btn--secondary" onClick={onNext}>Дальше</button>}
      </div>
    </form>
    <Card className="office-guide">
      <details open={wide}>
        <summary><ClipboardList size={17} aria-hidden="true" /> Инструкция</summary>
        <ol><li>Сверьте назначение в сводке с реестром.</li><li>Умножьте количество на тариф и вычтите расходы.</li><li>Сравните печать с образцом. Нажмите на каждое расхождение прямо в отчёте.</li></ol>
      </details>
      <div className="office-register">
        <h4>Реестр ведомства</h4>
        <div><p>{file.issuer}<br />Назначение: <b>{file.purpose}</b></p><Seal code={file.seal} /></div>
      </div>
      <details><summary><Calculator size={17} aria-hidden="true" /> Калькулятор</summary><CalcPad onUse={changeAmount} disabled={submitted} /></details>
    </Card>
  </div>;
}

function Shift({ learn, update, day }) {
  const remaining = Array.from({ length: OFFICE_LIMIT }, (_, i) => i).filter((i) => !hasClaim(learn, officeKey(day, i)));
  const completed = OFFICE_LIMIT - remaining.length;
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const slot = receipt?.slot ?? remaining[0];
  return <section className="office" data-testid="office">
    <header className="office-heading">
      <div><h2 className="ds-h2">Бюро финансовой проверки</h2><p>Лавка принимает документы от городских ведомств.</p></div>
      <div><span><Check size={16} aria-hidden="true" /> {completed} из {OFFICE_LIMIT}</span><span><Coins size={16} aria-hidden="true" /> {OFFICE_PAY} за отчёт</span></div>
    </header>
    {officeRefund(learn) > 0 && <p className="ds-sub">В кошелёк возвращены монеты за улучшения витрины · {officeRefund(learn)} мон.</p>}
    {error && <p role="status">{error}</p>}
    {slot == null ? <Card><h3>Смена закрыта</h3><p>Новые отчёты придут завтра.</p></Card> :
      <Desk key={slot} file={officeFile(day, slot)} receipt={receipt} onNext={() => setReceipt(null)} onSign={(serial) => {
        if (dayOf(Date.now()) !== day) {
          setError('Начались новые сутки. Откройте сегодняшнюю почту.');
          return;
        }
        update((state) => earn(state, OFFICE_PAY, officeKey(day, slot)), { settle: true });
        setReceipt({ serial, slot });
      }} />}
  </section>;
}

export default function Office({ learn, update, now }) {
  const day = dayOf(now);
  return <Shift key={day} learn={learn} update={update} day={day} />;
}
