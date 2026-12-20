import React, { useState } from 'react';
import './cartel.css';

const profit = [[80, 40], [110, 60]];
const names = ['Тимур', 'Гриша'];

function Skyline({ trips }) {
  return <svg className="ct-city" viewBox="0 0 360 95" aria-hidden="true">
    <circle cx="242" cy="47" r="40" fill="#fff7cd" />
    <path d="M0 25Q38 21 75 38T156 34T240 43T360 26V80H0" fill="#ac94e0" />
    <path d="M15 25h45m-25-5h12m90-4h28m130 6h25m-184 3h14" stroke="#ffefd6" strokeWidth="2" strokeLinecap="round" />
    <path d="M0 38Q60 53 103 36T231 52T360 36V80H0" fill="#715fa0" />
    <g transform="translate(0 15)">
      {[25,34,20,45,31,18,26,41,56,30,21,28,16,36,23,45,30,17].map((h,i) =>
        <g key={i} transform={`translate(${20*i} ${64-h})`}>
          <rect width="21" height={h} fill={i%2 ? '#43386e' : '#292448'} />
          {Array.from({length:Math.floor(h/9)},(_,j)=><path key={j} d={`M4 ${5+j*8}h4 m3 0h4`} stroke="#ffe9c7" opacity={(i+j)%3 ? .24 : .65} strokeWidth="3" />)}
        </g>)}
      <path d="M0 63H360V80H0Z" fill="#26253c"/>
      <path d="M0 64H360" stroke="#f9dcc9" strokeWidth="2"/>
      <path d="M0 72H360" stroke="#fdf8ff" strokeDasharray="10 8" opacity=".5"/>
      {trips.map((n,i)=>Array.from({length:n},(_,j)=>
        <g key={i+'-'+j} className="ct-bus" style={{ animationDelay: j * 90 + 'ms' }} transform={`translate(${i ? 190+j*54 : 170-j*54} 44) scale(${i ? 1 : -1} 1)`}>
          <rect width="46" height="18" rx="4" fill={i ? '#c5b7ff' : '#60efc0'}/>
          <path d="M3 7h29m3 0h9" stroke="#113339" strokeWidth="8"/>
          <path d="M10 3v8m8-8v8m8-8v8" stroke="#59938b"/>
          <path d="M0 13h46" stroke="#172333" opacity=".4" />
          <rect x="42" y="13" width="4" height="2" rx="1" fill="#fffbc7" />
          {[9,37].map(x=><circle key={x} cx={x} cy="18" r="4" fill="#091d1a" stroke="#aac5bd"/>)}
        </g>))}
    </g>
  </svg>;
}

export default function Cartel() {
  const [[a,b],set] = useState([0,0]);
  const x = profit[a][b], y = profit[b][a];
  const solo = a ? names[0] : names[1];
  return <section className="ct" aria-label="Рейсы и прибыль">
    <div className="ct-banner">
      <div className="ct-label">Центр → Вокзал</div>
      <div className="ct-title">Кто добавит рейс?</div>
      <Skyline trips={[a+2,b+2]} />
    </div>
    <div className="ct-grid">{[a,b].map((value,i)=>
      <div className="ct-panel" key={i} role="group" aria-label={names[i]}>
        <div>{names[i]}{(a || b) ? <span className="ct-gain">{(i ? y : x) > 80 ? '+' : ''}{(i ? y : x) - 80} кр.</span> : null}</div>
        <div key={i ? y : x} className="ct-score">{i ? y : x} кр.</div>
        <div className="ct-switch">{[0,1].map(n=>
          <button key={n} type="button" aria-pressed={value===n} onClick={()=>set(i ? [a,n] : [n,b])}>{n+2} рейса</button>)}</div>
      </div>)}</div>
    <div aria-live="polite" aria-atomic="true">
      <div className="ct-total">Прибыль за день <strong>{x} + {y} = {x+y} кр.</strong></div>
      <div className="ct-bar" aria-hidden="true"><i style={{ width: x / 1.6 + '%' }} /><i style={{ width: y / 1.6 + '%' }} /></div>
      {a!==b ? `${solo} получает на 30 крон больше, а соперник теряет 40. Добавьте третий рейс второму перевозчику. Сможет ли он вернуть часть потерь?`
        : a ? 'Оба получают по 60 вместо 80. Но если кто-то один уберёт рейс, его прибыль упадёт до 40. Это равновесие Нэша.'
        : 'Оба ограничили расписание двумя рейсами. Попробуйте добавить рейс только Тимуру. Что будет с общей прибылью?'}
    </div>
    <details><summary>Откуда взялись числа?</summary>
      Это условная прибыль после расходов. При четырёх рейсах каждый рейс приносит 40 крон, при шести — 20. При пяти рейсах тот, кто занял дополнительное время, перехватывает пассажиров и получает 110 крон за день. Второму остаётся 40.
    </details>
  </section>;
}
