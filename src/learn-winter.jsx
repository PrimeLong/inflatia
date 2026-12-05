import React, { useEffect, useRef, useState } from 'react';
import { Button, IconButton, Sheet, TopBar } from './ds.jsx';
import { ArrowUpRight, Check, Coins, Lock, Snowflake, X } from 'lucide-react';
import { dayOf } from './textbook/learn-state.js';
import { earn, hasClaim } from './learn/rewards.js';
import { winterSeason } from './learn/season.js';
import './winter-calendar.css';

// Title, short lecture, problem, numeric answer, worked solution.
const DAYS = [
  ['Первый снег', 'Бюджет задаёт предел расходов. Резерв вычитают до покупок.', 'Из 900 крон отложили 150. Сколько осталось на ярмарку?',750,'900 − 150 = 750 крон.'],
  ['Пекарня', 'Выручка равна цене, умноженной на число продаж.', 'Продали 18 булочек по 25 крон. Какова выручка?',450,'18 × 25 = 450.'],
  ['Каток', 'Аренда льда остаётся постоянной за смену. Чем больше гостей, тем меньше аренда в расчёте на человека.', 'Смена стоит 900 крон. Пришли 30 гостей. Сколько крон аренды приходится на гостя?',30,'900 / 30 = 30.'],
  ['Мандарины', 'Скидку считают от прежней цены. После скидки 15% остаётся оплатить 85%.', 'Ящик стоил 600 крон. Сколько заплатят после скидки 15%?',510,'600 × 0,85 = 510.'],
  ['Фонарики', 'Прибыль — остаток выручки после всех расходов, включая аренду.', 'Мастер получил 840 крон, потратил 320 на материалы и 200 на место. Какова прибыль?',320,'840 − 320 − 200 = 320.'],
  ['Лыжный прокат', 'Залог возвращают. Его включают в сумму, которую нужно иметь при себе, но не в стоимость проката.', 'Прокат стоит 80 крон в час, залог 500. Сколько нужно иметь для трёх часов?',740,'3 × 80 + 500 = 740.'],
  ['Горячее какао', 'Маржинальный доход — цена минус переменные расходы на одну порцию.', 'Какая сумма с порции за 75 крон останется на аренду, если ингредиенты стоят 28?',47,'75 − 28 = 47.'],
  ['Билет на поезд', 'Альтернативная стоимость — ценность лучшей упущенной возможности.', 'В часы поездки можно было провести две экскурсии по 350 крон. Каков упущенный заработок?',700,'2 × 350 = 700.'],
  ['Посылка', 'Средняя цена единицы включает доставку, распределённую по всей партии.', 'Восемь кружек стоят 960 крон вместе, доставка 160. Сколько стоит одна с доставкой?',140,'1120 / 8 = 140.'],
  ['Снежный склад', 'Конечный запас равен начальному плюс поступления минус отгрузки.', 'На складе 48 санок, привезли 26, отправили 35. Сколько осталось?',39,'48 + 26 − 35 = 39.'],
  ['Ёлочная мастерская', 'Производительность — выпуск за единицу времени.', 'Трое мастеров за два часа собрали 48 звёзд. Сколько звёзд приходится на человеко-час?',8,'48 / (3 × 2) = 8.'],
  ['Почтовый тариф', 'Тариф из двух частей включает фиксированную плату и цену каждой единицы веса.', 'Отправка стоит 50 крон плюс 12 за килограмм. Сколько стоят 4 кг?',98,'50 + 12 × 4 = 98.'],
  ['Декабрьский вклад', 'Процент за период начисляется на сумму вклада в начале периода.', 'На вклад 2400 крон начислили 2% за месяц. Сколько крон составили проценты?',48,'2400 × 0,02 = 48.'],
  ['Шерстяные шарфы', 'Точка безубыточности достигается, когда маржинальный доход покрывает постоянные расходы.', 'Аренда 600 крон. Каждый шарф приносит 75 сверх стоимости пряжи. Сколько нужно продать?',8,'600 / 75 = 8.'],
  ['Зимняя корзина', 'Индекс цен сравнивает стоимость одной и той же корзины в двух периодах.', 'Корзина подорожала с 800 до 880 крон. На сколько процентов?',10,'80 / 800 × 100 = 10%.'],
  ['Ледяная переправа', 'Пропускная способность всей линии ограничена самым медленным этапом.', 'За час касса продаёт 90 билетов, паром перевозит 64 человека. Сколько максимум переправится за два часа?',128,'64 × 2 = 128.'],
  ['Валютное окно', 'Если курс задан в кронах за единицу валюты, сумму покупки умножают на курс.', 'Для поездки нужны 16 талеров по 7,5 кроны. Сколько крон обменять без комиссии?',120,'16 × 7,5 = 120.'],
  ['Фонд площади', 'Дефицит бюджета возникает, когда расходы превышают доходы.', 'Город собрал 1800 крон, каток и освещение стоят 2150. Сколько не хватает?',350,'2150 − 1800 = 350.'],
  ['Снежный автобус', 'Коэффициент загрузки — занятые места, делённые на вместимость.', 'В автобусе 40 мест и 32 пассажира. Какова загрузка в процентах?',80,'32 / 40 × 100 = 80%.'],
  ['Две гирлянды', 'Срок окупаемости равен дополнительным расходам, делённым на экономию за период.', 'Экономная гирлянда дороже на 180 крон и экономит 30 за сезон. За сколько сезонов окупится разница?',6,'180 / 30 = 6.'],
  ['Зимний спрос', 'Цена равновесия уравнивает спрос и предложение.', 'Спрос на венки равен 60 − P, предложение — 2P. При какой цене количества равны?',20,'60 − P = 2P, значит P = 20.'],
  ['Сапожная мастерская', 'Предельные издержки показывают цену дополнительного выпуска.', 'Расходы на 10 пар — 700 крон, на 11 — 754. Сколько стоит изготовить одиннадцатую пару?',54,'754 − 700 = 54.'],
  ['Подарочная карта', 'Предоплата приносит деньги до передачи товара. Неиспользованный остаток остаётся обязательством магазина.', 'На карту внесли 500 крон и купили книгу за 315. Сколько магазин ещё должен предоставить товарами?',185,'500 − 315 = 185.'],
  ['Резерв на метель', 'Ожидаемые расходы учитывают вероятность каждого исхода.', 'Вероятность метели 25%. Уборка обойдётся в 800 крон, без метели расходов нет. Чему равны ожидаемые расходы?',200,'0,25 × 800 = 200.'],
  ['Ночной тариф', 'Среднее за несколько покупок взвешивают по их объёму.', 'Каток использовал 30 кВт·ч по 4 кроны и 10 по 8. Какова средняя цена кВт·ч?',5,'(30 × 4 + 10 × 8) / 40 = 5.'],
  ['Два прилавка', 'Доля рынка — продажи одного продавца относительно всех продаж на рынке.', 'Из 240 венков первый прилавок продал 72. Сколько процентов рынка он занял?',30,'72 / 240 × 100 = 30%.'],
  ['Праздничная смена', 'Реальную покупательную способность считают делением индекса дохода на индекс цен.', 'Доход вырос на 21%, цены на 10%. На сколько процентов вырос реальный доход?',10,'1,21 / 1,10 = 1,10.'],
  ['Последний рейс', 'Невозвратные расходы уже понесены. Решение о рейсе зависит от дополнительных доходов и затрат.', 'Билеты дадут 480 крон, топливо стоит 170. Аренда уже оплачена. Сколько добавит рейс к прибыли?',310,'480 − 170 = 310.'],
  ['Обмен подарками', 'Обмен может создавать выгоду для обоих участников, если их оценки различаются.', 'Покупатель ценит санки в 850 крон и платит 720. Каков его выигрыш в кронах?',130,'850 − 720 = 130.'],
  ['Инвентаризация', 'Амортизация распределяет стоимость оборудования по сроку его службы.', 'Станок за 3600 крон служит шесть лет. При равномерном списании до нуля сколько спишут за год?',600,'3600 / 6 = 600.'],
  ['Закрытие ярмарки', 'Денежный поток отражает фактические поступления и выплаты за период.', 'В кассе было 300 крон. Поступило 1800, поставщикам заплатили 950, работникам 420. Сколько в кассе?',730,'300 + 1800 − 950 − 420 = 730.'],
];

const reward = (day) => day === 31 ? 12 : day % 7 === 0 ? 8 : 4;
const claimKey = (day) => `winter26:${day}`;
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const offset = (new Date(Date.UTC(2026, 11, 1)).getUTCDay() + 6) % 7;

export default function Winter({ learn, update }) {
  const today = dayOf(Date.now());
  const current = Number(today.slice(-2));
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(current);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const entry = useRef(null);
  const returnFocus = useRef(null);
  const [bannerVisible, setBannerVisible] = useState(true);
  useEffect(() => {
    if (!entry.current || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([point]) => setBannerVisible(point.isIntersecting));
    observer.observe(entry.current);
    return () => observer.disconnect();
  }, []);
  if (!winterSeason(today)) return null;

  const day = Math.min(selected, current);
  const [title, lecture, question, expected, solution] = DAYS[day - 1];
  const done = hasClaim(learn, claimKey(day));
  const completed = DAYS.filter((_, i) => hasClaim(learn, claimKey(i + 1))).length;
  const close = () => setOpen(false);
  const openToday = (event) => {
    returnFocus.current = event.currentTarget;
    select(current);
    setOpen(true);
  };
  function select(date) {
    setSelected(date);
    setAnswer('');
    setFeedback('');
  }
  function check(e) {
    e.preventDefault();
    const now = dayOf(Date.now());
    if (!winterSeason(now) || Number(now.slice(-2)) < day) return;
    if (!answer.trim() || Number(answer.replace(',', '.')) !== expected) {
      setFeedback('Пока не сходится. Перечитайте условие и попробуйте ещё раз.');
      return;
    }
    update((state) => earn(state, reward(day), claimKey(day)), { settle: true });
    setFeedback('');
  }

  return <>
    <button type="button" ref={entry} className="winter-entry" data-testid="winter-entry" onClick={openToday}>
      <span className="winter-ticket" aria-hidden="true"><Snowflake size={16} /><b>{current}</b><small>дек.</small></span>
      <span className="winter-entry-copy"><b>Зимняя ярмарка</b><span>{DAYS[current - 1][0]}</span></span>
      <ArrowUpRight size={20} aria-hidden="true" />
    </button>
    <button hidden={bannerVisible} type="button" className="winter-shortcut" onClick={openToday} aria-label="Открыть зимнюю ярмарку"><Snowflake size={19} aria-hidden="true" /><span>Ярмарка</span></button>
    {open && <Sheet label="Календарь зимней ярмарки" testid="winter-calendar" className="ds-sheet ds-rise winter-sheet" onClose={close} returnTo={() => returnFocus.current || entry.current}>
      <TopBar title="Зимняя ярмарка" right={<IconButton icon={X} label="Закрыть календарь" onClick={close} />} />
      <div className="winter-layout">
        <section className="winter-month" aria-label="Декабрь 2026">
          <header><div><span>2026</span><h2>Декабрь</h2></div><span><Check size={15} aria-hidden="true" /> {completed} / 31</span></header>
          <div className="winter-days" role="group" aria-label="Даты">
            {weekdays.map((label) => <span className="winter-weekday" key={label} aria-hidden="true">{label}</span>)}
            {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} aria-hidden="true" />)}
            {DAYS.map(([name], i) => {
              const date = i + 1;
              const claimed = hasClaim(learn, claimKey(date));
              const future = date > current;
              return <button type="button" key={date} aria-label={`${date} декабря · ${future ? 'ещё закрыто' : name}${claimed ? ' · награда получена' : ''}`}
                aria-current={date === current ? 'date' : undefined} aria-pressed={date === day} disabled={future}
                data-done={claimed || undefined} onClick={() => select(date)}>
                {date}{future ? <Lock size={10} aria-hidden="true" /> : claimed ? <Check size={11} aria-hidden="true" /> : null}
              </button>;
            })}
          </div>
          <p className="ds-sub">Новые задачи открываются каждый день. К пропущенным можно вернуться в декабре.</p>
        </section>
        <article key={day} className="winter-programme" aria-label={`${day} декабря`}>
          <header><time dateTime={`2026-12-${String(day).padStart(2, '0')}`}>{day} декабря{day === current ? ' · сегодня' : ''}</time><span><Coins size={15} aria-hidden="true" /> {reward(day)}</span></header>
          <h2>{title}</h2>
          <p className="winter-lecture">{lecture}</p>
          <div className="winter-problem">
            <h3>Задача дня</h3><p>{question}</p>
            {done ? <div className="winter-earned" role="status"><Check size={17} aria-hidden="true" /><div><strong>Награда получена</strong><p>{solution}</p></div></div> :
              <form onSubmit={check}>
                <label className="ds-label">Ваш ответ<input className="ds-field" inputMode="decimal" required value={answer}
                  onChange={(e) => { setAnswer(e.target.value); setFeedback(''); }} /></label>
                <Button type="submit">Проверить</Button>
                {feedback && <p className="winter-feedback" role="status">{feedback}</p>}
              </form>}
          </div>
        </article>
      </div>
    </Sheet>}
  </>;
}
