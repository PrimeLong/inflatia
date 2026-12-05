import React, { useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import '../workshop.css';

const MODELS = {
  demand: { label: 'Спрос', group: 'market', a: 80, b: 1.1, formula: 'P = a − bQ', names: ['Начальная цена', 'Снижение за единицу'], value: (q, a, b) => Math.max(0, a - b * q) },
  supply: { label: 'Предложение', group: 'market', a: 12, b: 0.8, formula: 'P = a + bQ', names: ['Начальная цена', 'Рост за единицу'], value: (q, a, b) => a + b * q },
  revenue: { label: 'Выручка', group: 'firm', a: 70, b: 0.8, formula: 'R = Q · max(0, a − bQ)', names: ['Начальная цена', 'Наклон спроса'], value: (q, a, b) => q * Math.max(0, a - b * q) },
  cost: { label: 'Издержки', group: 'firm', a: 100, b: 8, formula: 'C = a + bQ', names: ['Постоянные расходы', 'Расход на единицу'], value: (q, a, b) => a + b * q },
};
const palette = ['#69e1c4', '#ffb974', '#a7b9ff', '#f79ebc'];
const curve = (kind, id) => ({ kind, id, a: MODELS[kind].a, b: MODELS[kind].b });
const fmt = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const Y = (line, q) => MODELS[line.kind].value(q, line.a, line.b);

export default function FunctionLab() {
  const [group, setGroup] = useState('market');
  const [all, setAll] = useState([curve('demand', 0), curve('supply', 1), curve('revenue', 2), curve('cost', 3)]);
  const [q, setQ] = useState(40);
  const uid = useId();
  const lines = all.filter((line) => MODELS[line.kind].group === group);
  const samples = Array.from({ length: 101 }, (_, i) => i);
  const peak = Math.max(1, ...lines.flatMap((l) => samples.map((n) => Y(l, n))));
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const top = 4 * unit * Math.ceil(peak / 4 / unit);
  const x = (n) => 54 + n * 4.3;
  const y = (n) => 238 - n / top * 210;
  const edit = (id, patch) => setAll((old) => old.map((l) => l.id === id ? { ...l, ...patch } : l));
  const left = group === 'market' ? 'Цена, кр./ед.' : 'Сумма, кр.';
  return <section className="function-lab"><header><h1>Лаборатория функций</h1><p>Сравните кривые и проследите, сколько стоит каждая следующая единица выпуска.</p></header>
    <div className="lab-tabs">{[['market','Рынок'],['firm','Фирма']].map(([key,label]) => <button key={key} aria-pressed={group === key} onClick={() => setGroup(key)}>{label}</button>)}</div>
    <div className="lab-layout"><div className="lab-plot"><svg viewBox="0 0 510 278" role="img" aria-label={`График функций. ${left} по вертикали, объём по горизонтали`}>
      <text x="9" y="16">{left}</text>
      {[0,1,2,3,4].map((i) => <g key={i}><line x1="54" x2="484" y1={y(top*i/4)} y2={y(top*i/4)} /><text x="48" textAnchor="end" y={y(top*i/4)+4}>{fmt(top*i/4)}</text></g>)}
      {[0,20,40,60,80,100].map((n) => <g key={n}><line x1={x(n)} x2={x(n)} y1="28" y2="238" /><text x={x(n)} y="254" textAnchor="middle">{n}</text></g>)}
      <text x="484" y="273" textAnchor="end">Объём Q, ед.</text>
      <line x1={x(q)} x2={x(q)} y1="28" y2="238" style={{stroke:'#d1e4eb',strokeDasharray:'3 4'}} />
      {lines.map((l,i) => <g key={l.id}><polyline points={samples.map((n) => x(n)+','+y(Y(l,n))).join(' ')} fill="none" stroke={palette[i]} strokeWidth="3" /><circle cx={x(q)} cy={y(Y(l,q))} r="5" fill={palette[i]} stroke="#142b38" strokeWidth="2"/></g>)}</svg>
      <label>Объём Q <output>{q} ед.</output><input type="range" min="0" max="100" value={q} onChange={(e) => setQ(Number(e.target.value))}/></label>
      <div className="lab-values">{lines.map((l,i) => <span key={l.id} style={{color:palette[i]}}>{MODELS[l.kind].label} <b>{fmt(Y(l,q))}</b></span>)}</div></div>
      <div className="lab-lines">{lines.map((l,i) => <article key={l.id}><header><b><i style={{background:palette[i]}}/>{MODELS[l.kind].label}</b><button type="button" aria-label={`Удалить функцию ${i+1}`} onClick={() => setAll(all.filter((v) => v.id !== l.id))}><Trash2 size={16}/></button></header><code>{MODELS[l.kind].formula}</code>
        {['a','b'].map((k,j) => <label key={k}>{MODELS[l.kind].names[j]} <output>{fmt(l[k])}</output><input type="range" min="0" max={k === 'a' ? 200 : l.kind === 'cost' ? 20 : 3} step={k === 'a' ? 1 : 0.1} value={l[k]} onChange={(e) => edit(l.id,{[k]:Number(e.target.value)})}/></label>)}</article>)}
        {lines.length < 4 && <div className="lab-add"><label htmlFor={uid}><Plus size={16}/> Добавить кривую</label><select id={uid} value="" onChange={(e) => setAll([...all,curve(e.target.value,Math.max(0,...all.map((v) => v.id))+1)])}><option value="" disabled>Выберите функцию</option>{Object.entries(MODELS).filter(([,m]) => m.group === group).map(([k,m]) => <option key={k} value={k}>{m.label}</option>)}</select></div>}</div>
    </div></section>;
}
