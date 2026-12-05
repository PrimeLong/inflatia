import React, { useState } from 'react';
import { Button } from './ds.jsx';
import { CalcPad } from './calc-pad.jsx';
import { dayOf } from './textbook/learn-state.js';
import { earn, hasClaim } from './learn/rewards.js';
import { officeKey, officeFile, officeRefund, OFFICE_LIMIT, OFFICE_PAY } from './learn/office.js';
import './workshop.css';

function Desk({ file: f, onSign }) {
  const [flags, setFlags] = useState(0);
  const [amount, setAmount] = useState('');
  const [feedback, setFeedback] = useState('');
  function sign() {
    if (!amount.trim() || Number(amount.replace(',', '.')) !== f.total) return setFeedback('Пересчитайте поступления и вычтите расходы. В поле нужен фактический остаток.');
    if (flags !== f.faults) return setFeedback('Остаток рассчитан верно. Сверьте отмеченные нарушения с назначением, суммой и кодом печати.');
    onSign();
  }
  return <div className="office-grid">
    <aside className="office-guide"><h3>Инструкция ревизора</h3>
      <ol><li>Сверьте назначение в сводке с реестром.</li><li>Умножьте количество на тариф и вычтите расходы.</li><li>Сравните код печати с образцом. Отметьте каждое расхождение.</li></ol>
      <h4>Реестр ведомства</h4><p>{f.issuer}<br/>Назначение — {f.purpose}<br/>Код печати — <strong>{f.seal}</strong></p>
      <details><summary>Калькулятор</summary><CalcPad onUse={(v) => setAmount(String(v))} /></details>
    </aside>
    <article className="office-paper"><header><small>Входящий № {f.serial}</small><h3>{f.issuer}</h3></header>
      <p>За смену оформлено {f.quantity} {f.units}. Назначение по сводке — <b>{f.printedPurpose}</b>.</p>
      <dl>{[['Тариф за единицу', f.rate], ['Расходы смены', f.cost], ['Остаток по сводке', f.printedTotal]].map(([label, n]) => <React.Fragment key={label}><dt>{label}</dt><dd>{n} кр.</dd></React.Fragment>)}</dl>
      <div className="office-stamp" aria-label={`Печать ${f.printedSeal}`}>{f.printedSeal}</div>
      <label>Фактический остаток, кр.<input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setFeedback(''); }} /></label>
      <fieldset><legend>Где обнаружена ошибка?</legend>{['Назначение', 'Остаток', 'Печать'].map((x, i) => <label key={x}><input type="checkbox" checked={!!(flags & (1 << i))} onChange={() => { setFlags(flags ^ (1 << i)); setFeedback(''); }} /> {x}</label>)}</fieldset>
      <Button onClick={sign}>{flags ? 'Вернуть на исправление' : 'Заверить отчёт'}</Button><p role="status">{feedback}</p>
    </article></div>;
}
export default function Office({ learn, update, now }) {
  const day = dayOf(now);
  const slot = Array.from({ length: OFFICE_LIMIT }, (_, i) => i).find((i) => !hasClaim(learn, officeKey(day, i)));
  const [receipt, setReceipt] = useState('');
  return <section className="office"><h2>Бюро финансовой проверки</h2>
    <p>Смена · {slot ?? OFFICE_LIMIT} из {OFFICE_LIMIT} отчётов закрыто · {OFFICE_PAY} монеты за отчёт</p>
    {officeRefund(learn) > 0 && <p>В кошелёк возвращены монеты за улучшения витрины — {officeRefund(learn)}.</p>}
    <p role="status">{receipt}</p>{slot == null ? <h3>Смена закрыта. Новая почта придёт завтра.</h3> :
      <Desk key={officeKey(day, slot)} file={officeFile(day, slot)} onSign={() => {
        if (dayOf(Date.now()) !== day) return setReceipt('Начались новые сутки. Откройте сегодняшнюю почту.');
        update((s) => earn(s, OFFICE_PAY, officeKey(day, slot)), { settle: true });
        setReceipt(`Отчёт № ${officeFile(day, slot).serial} закрыт. Начислено ${OFFICE_PAY} монеты.`);
      }} />}</section>;
}
