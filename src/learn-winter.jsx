import React, { useEffect, useRef, useState } from 'react';
import { Button, IconButton, Sheet, TopBar } from './ds.jsx';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpenText, CalendarDays, Check, ChevronDown, Coins, Lock, Snowflake, X } from 'lucide-react';
import { dayOf } from './textbook/learn-state.js';
import { earn, hasClaim } from './learn/rewards.js';
import { winterSeason } from './learn/season.js';
import { WINTER_ACTS, WINTER_DAYS } from './learn/winter-programme.js';
import { useActivityDraft } from './learn/activity-draft.js';
import './winter-calendar.css';

const reward = (day) => day === 31 ? 12 : day % 7 === 0 ? 8 : 4;
const claimKey = (day) => `winter26:${day}`;
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const offset = (new Date(Date.UTC(2026, 11, 1)).getUTCDay() + 6) % 7;
const INITIAL = { index: 0, cleared: false };
function cleanAttempts(saved) {
  const attempts = {};
  WINTER_DAYS.forEach(({ steps }, i) => {
    const attempt = saved?.[i + 1];
    if (Number.isInteger(attempt?.index) && attempt.index >= 0 && attempt.index < steps.length) {
      attempts[i + 1] = { index: attempt.index, cleared: attempt.cleared === true && attempt.index < steps.length - 1 };
    }
  });
  return attempts;
}

function MarketLedger({ table }) {
  return <div className="winter-ledger">
    <table>
      <caption>{table.title}</caption>
      <thead><tr>{table.headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{table.rows.map(([label, ...cells]) => <tr key={label}><th scope="row">{label}</th>
        {cells.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export default function Winter({ learn, update }) {
  const today = dayOf(Date.now());
  const current = Number(today.slice(-2));
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(current);
  const [datesOpen, setDatesOpen] = useState(false);
  const [attempts, setAttempts] = useActivityDraft('winter', '2026-12', cleanAttempts);
  const [answer, setAnswer] = useState('');
  const [incorrect, setIncorrect] = useState(false);
  const entry = useRef(null);
  const returnFocus = useRef(null);
  const dayHeading = useRef(null);
  const taskHeading = useRef(null);
  const questionHeading = useRef(null);
  const [bannerVisible, setBannerVisible] = useState(true);
  useEffect(() => {
    if (!entry.current || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([point]) => setBannerVisible(point.isIntersecting));
    observer.observe(entry.current);
    return () => observer.disconnect();
  }, []);
  if (!winterSeason(today)) return null;

  const day = Math.min(selected, current);
  const programme = WINTER_DAYS[day - 1];
  const act = WINTER_ACTS.findLast((part) => part.from <= day);
  const { index, cleared } = attempts[day] || INITIAL;
  const { steps } = programme;
  const step = steps[index];
  const done = hasClaim(learn, claimKey(day));
  const completed = WINTER_DAYS.filter((_, i) => hasClaim(learn, claimKey(i + 1))).length;
  const close = () => setOpen(false);
  const openToday = (event) => {
    returnFocus.current = event.currentTarget;
    select(current);
    setOpen(true);
  };
  const changeAnswer = (value) => { setAnswer(value); setIncorrect(false); };
  function select(date) {
    setSelected(date);
    setDatesOpen(false);
    changeAnswer('');
  }
  function next() {
    setAttempts((previous) => ({ ...previous, [day]: { index: index + 1, cleared: false } }));
    changeAnswer('');
    requestAnimationFrame(() => questionHeading.current?.focus());
  }
  function check(e) {
    e.preventDefault();
    const now = dayOf(Date.now());
    if (done || cleared || !winterSeason(now) || Number(now.slice(-2)) < day) return;
    const value = answer.trim().replace(/(?<=\d)[ \u00a0\u202f](?=\d)/g, '').replace('−', '-').replace(',', '.');
    if (!/^-?\d+(?:\.\d+)?$/.test(value) || Number(value) !== step.answer) {
      setIncorrect(true);
      return;
    }
    if (index === steps.length - 1) {
      update((state) => earn(state, reward(day), claimKey(day)), { settle: true });
      setAttempts(({ [day]: _finished, ...previous }) => previous);
      requestAnimationFrame(() => taskHeading.current?.focus({ preventScroll: true }));
    } else {
      setAttempts((previous) => ({ ...previous, [day]: { index, cleared: true } }));
    }
    setIncorrect(false);
  }

  return <>
    <button type="button" ref={entry} className="winter-entry" data-testid="winter-entry" onClick={openToday}>
      <span className="winter-ticket" aria-hidden="true"><Snowflake size={16} /><b>{current}</b><small>дек.</small></span>
      <span className="winter-entry-copy"><b>Зимняя ярмарка</b><span>{WINTER_DAYS[current - 1].title}</span></span>
      <ArrowUpRight size={20} aria-hidden="true" />
    </button>
    <button hidden={bannerVisible} type="button" className="winter-shortcut" onClick={openToday} aria-label="Открыть зимнюю ярмарку"><Snowflake size={19} aria-hidden="true" /><span>Ярмарка</span></button>
    {open && <Sheet label="Календарь зимней ярмарки" testid="winter-calendar" className="ds-sheet ds-rise winter-sheet" onClose={close} returnTo={() => returnFocus.current || entry.current}>
      <div className="winter-top"><TopBar title="Зимняя ярмарка" right={<IconButton icon={X} label="Закрыть календарь" onClick={close} />} /></div>
      <div className="winter-layout">
        <section className="winter-month" aria-label="Декабрь 2026">
          <button type="button" className="winter-date-toggle" aria-expanded={datesOpen} aria-controls="winter-dates" onClick={() => setDatesOpen(!datesOpen)}>
            <CalendarDays size={18} aria-hidden="true" /><span>Календарь декабря</span><small>{completed} / 31</small><ChevronDown size={16} aria-hidden="true" />
          </button>
          <div className="winter-month-body" id="winter-dates" data-expanded={datesOpen}>
            <header><div><span>2026</span><h2>Декабрь</h2></div><span aria-label={`Пройдено ${completed} из 31`}><Check size={15} aria-hidden="true" /> {completed} / 31</span></header>
            <div className="winter-days" role="group" aria-label="Даты">
              {weekdays.map((label) => <span className="winter-weekday" key={label} aria-hidden="true">{label}</span>)}
              {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} aria-hidden="true" />)}
              {WINTER_DAYS.map(({ title }, i) => {
                const date = i + 1;
                const claimed = hasClaim(learn, claimKey(date));
                const future = date > current;
                const inProgress = !claimed && !!attempts[date];
                return <button type="button" key={date} style={{ '--week': Math.floor((i + offset) / 7) }} aria-label={`${date} декабря · ${future ? 'ещё закрыто' : title}${claimed ? ' · награда получена' : inProgress ? ' · начато' : ''}`}
                  aria-current={date === current ? 'date' : undefined} aria-pressed={date === day} disabled={future}
                  data-done={claimed || undefined} data-in-progress={inProgress || undefined} onClick={() => {
                    select(date);
                    requestAnimationFrame(() => dayHeading.current?.focus());
                  }}>
                  {date}{future ? <Lock size={10} aria-hidden="true" /> : claimed ? <Check size={11} aria-hidden="true" /> : null}
                </button>;
              })}
            </div>
            <p className="ds-sub">К пропущенным дням можно вернуться до конца декабря.</p>
          </div>
        </section>
        <article key={day} className="winter-programme" aria-label={`${day} декабря`}>
          <header>
            <div>
              <time dateTime={`2026-12-${String(day).padStart(2, '0')}`}>{day} декабря{day === current ? ' · сегодня' : ''}</time>
              <span className="winter-act">{act.title}</span>
            </div>
            <span><Coins size={15} aria-hidden="true" /> {reward(day)} <span className="ds-sr">монет</span></span>
            <h2 tabIndex={-1} ref={dayHeading}>{programme.title}</h2>
          </header>
          <section className="winter-lecture" aria-label="Лекция">
            <div className="winter-lecture-head">
              <h3><BookOpenText size={17} aria-hidden="true" /> {programme.topic}</h3>
              <button className="winter-jump" type="button" onClick={() => taskHeading.current?.focus()}><ArrowDown size={15} aria-hidden="true" />{done ? 'К разбору' : 'К заданию'}</button>
            </div>
            {programme.lecture.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
          <section className="winter-problem" aria-labelledby="winter-task-title">
            <div className="winter-problem-head">
              <h3 id="winter-task-title" tabIndex={-1} ref={taskHeading}>{done ? 'Разбор дня' : 'Задача дня'}</h3>
              {!done && <span>{index + 1} / {steps.length}</span>}
            </div>
            {programme.table && <MarketLedger table={programme.table} />}
            {done ? <>
              <div className="winter-earned" role="status"><Check size={17} aria-hidden="true" /><strong>Награда получена</strong></div>
              <ol className="winter-recap">{steps.map(({ question, explanation }) => <li key={question}><b>{question}</b><p>{explanation}</p></li>)}</ol>
            </> : <div className="winter-step" key={index}>
              <h4 tabIndex={-1} ref={questionHeading}>{step.question}</h4>
              {cleared ? <>
                <div className="winter-earned" role="status"><Check size={17} aria-hidden="true" /><div><strong>Верно</strong><p>{step.explanation}</p></div></div>
                <Button onClick={next} icon={ArrowRight}>К следующему шагу</Button>
              </> : <form onSubmit={check}>
                {step.options ?
                  <fieldset className="winter-choices">
                    <legend className="ds-sr">Варианты ответа</legend>
                    {step.options.map((option, i) => <label key={option} className="winter-option">
                      <input type="radio" name="winter-answer" value={i} checked={answer === String(i)} required onChange={(e) => changeAnswer(e.target.value)} />
                      <span>{option}</span>
                    </label>)}
                  </fieldset> : <label className="ds-label winter-number">Ваш ответ <span>({step.unit})</span>
                    <input className="ds-field" inputMode="decimal" autoComplete="off" required value={answer} onChange={(e) => changeAnswer(e.target.value)} />
                  </label>}
                <Button type="submit">Проверить</Button>
                {incorrect && <p className="winter-feedback" role="status">Пока не сходится. {step.hint}</p>}
              </form>}
            </div>}
          </section>
        </article>
      </div>
    </Sheet>}
  </>;
}
