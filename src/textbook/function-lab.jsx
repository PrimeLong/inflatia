import React, { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../ds.jsx';
import { PlaneViewer } from '../plane-view.jsx';
import './function-lab.css';

const MODELS = {
  demand: { label: 'Спрос', symbol: 'D', group: 'market', a: 80, b: 1.1, formula: 'P = max(0, a − bQ)', names: ['Начальная цена', 'Снижение за единицу'], value: (q, a, b) => Math.max(0, a - b * q) },
  supply: { label: 'Предложение', symbol: 'S', group: 'market', a: 12, b: 0.8, formula: 'P = a + bQ', names: ['Начальная цена', 'Рост за единицу'], value: (q, a, b) => a + b * q },
  revenue: { label: 'Выручка', symbol: 'R', group: 'firm', a: 70, b: 0.8, formula: 'R = Q × max(0, a − bQ)', names: ['Начальная цена', 'Снижение за единицу'], value: (q, a, b) => q * Math.max(0, a - b * q) },
  cost: { label: 'Издержки', symbol: 'C', group: 'firm', a: 100, b: 8, formula: 'C = a + bQ', names: ['Постоянные расходы', 'Расход на единицу'], value: (q, a, b) => a + b * q },
};
const COLORS = ['blue', 'rust', 'teal', 'gold'];
const fmt = (value) => value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });

function marketEquilibrium(curves, values) {
  const demand = curves.filter(({ kind }) => kind === 'demand');
  const supply = curves.filter(({ kind }) => kind === 'supply');
  if (demand.length !== 1 || supply.length !== 1) return null;
  const d = demand[0].id;
  const s = supply[0].id;
  const startDemand = values[d + 'a'];
  const startSupply = values[s + 'a'];
  const demandSlope = values[d + 'b'];
  const supplySlope = values[s + 'b'];
  if (demandSlope + supplySlope === 0 || startDemand < startSupply ||
      (startSupply === 0 && supplySlope === 0)) return null;
  const x = (startDemand - startSupply) / (demandSlope + supplySlope);
  if (x > 100) return null;
  return { x, y: startSupply + supplySlope * x };
}

function Workspace({ group }) {
  const [lines, setLines] = useState(() => [{ id: 1, kind: group === 'market' ? 'demand' : 'revenue', color: COLORS[0] }]);
  const id = useRef(1);
  const [values, setValues] = useState(() => {
    const model = MODELS[group === 'market' ? 'demand' : 'revenue'];
    return { q: 40, '1a': model.a, '1b': model.b };
  });
  const [kind, setKind] = useState(group === 'market' ? 'supply' : 'cost');
  const market = group === 'market';
  const yLabel = market ? 'Цена, кр./ед.' : 'Сумма, кр.';
  function set(key, v) { setValues((old) => ({ ...old, [key]: Number(v) })); }
  function add() {
    const next = ++id.current;
    const model = MODELS[kind];
    const color = COLORS.find((candidate) => !lines.some((line) => line.color === candidate));
    setValues((old) => ({ ...old, [next + 'a']: model.a, [next + 'b']: model.b }));
    setLines((old) => [...old, { id: next, kind, color }]);
  }
  const evaluate = (line, q, v) => MODELS[line.kind].value(q, v[line.id + 'a'] ?? MODELS[line.kind].a, v[line.id + 'b'] ?? MODELS[line.kind].b);
  const equilibrium = market ? marketEquilibrium(lines, values) : null;
  function build(v) {
    const cross = market ? marketEquilibrium(lines, v) : null;
    return {
      xDomain: [0, 100], yDomain: [0, market ? 260 : 3400], xLabel: 'Объём Q', yLabel,
      curves: lines.map((line) => ({
        id: line.id, label: MODELS[line.kind].symbol + line.id, labelPos: 0.55, color: line.color,
        dom: [0, 100], fn: (q) => evaluate(line, q, v),
      })),
      points: [
        ...lines.map((line) => ({ x: v.q, y: evaluate(line, v.q, v), color: line.color, guide: true, small: true })),
        ...(cross ? [{ ...cross, label: 'E', color: 'teal' }] : []),
      ],
    };
  }
  return <div className="lab-grid">
    <div className="lab-chart">
      <PlaneViewer key={group} inline title={yLabel} scene={build(values)} model={{ build, values }} values={values} />
      <label className="lab-slider">Объём <span className="lab-value">{values.q} ед.</span>
        <input type="range" min="0" max="100" value={values.q} onChange={(e) => set('q', e.target.value)} />
      </label>
      {equilibrium && <p className="lab-equilibrium" data-testid="lab-equilibrium">
        <strong>Точка равновесия E</strong><span>{fmt(equilibrium.x)} ед. · {fmt(equilibrium.y)} кр./ед.</span>
      </p>}
      <div className="lab-readings">{lines.map((line) => <div key={line.id} data-tone={line.color}>
        <span>{MODELS[line.kind].label} {line.id}</span><strong>{fmt(evaluate(line, values.q, values))} {market ? 'кр./ед.' : 'кр.'}</strong>
      </div>)}</div>
    </div>
    <section className="lab-controls" aria-label="Параметры функций">
      {lines.map((line) => {
        const model = MODELS[line.kind];
        return <article className="lab-curve" key={line.id} data-tone={line.color}>
          <header><h2>{model.label} {line.id}</h2><button type="button" className="ds-chip" aria-label={`Удалить: ${model.label} ${line.id}`} onClick={() => {
            setLines((old) => old.filter((item) => item.id !== line.id));
            setValues(({ [line.id + 'a']: _a, [line.id + 'b']: _b, ...rest }) => rest);
          }}><Trash2 size={16} /></button></header>
          <code>{model.formula}</code>
          {['a', 'b'].map((key, i) => <label className="lab-slider" key={key}>
            {model.names[i]} <span className="lab-value">{fmt(values[line.id + key])}</span>
            <input type="range" min={key === 'b' && line.kind === 'revenue' ? 0.6 : 0} max={key === 'a' ? (market ? 100 : line.kind === 'cost' ? 150 : 90) : line.kind === 'cost' ? 20 : 1.5} step={key === 'a' ? 1 : 0.1}
              value={values[line.id + key]} onChange={(e) => set(line.id + key, e.target.value)} />
          </label>)}
        </article>;
      })}
      {lines.length === 0 && <p className="ds-sub">Выберите функцию, чтобы построить кривую.</p>}
      <div className="lab-add">
        <select className="ds-field" aria-label="Тип функции" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(MODELS).filter(([, model]) => model.group === group).map(([key, model]) => <option key={key} value={key}>{model.label}</option>)}
        </select>
        <Button icon={Plus} disabled={lines.length === COLORS.length} onClick={add}>Добавить</Button>
      </div>
    </section>
  </div>;
}

export default function FunctionLab() {
  const [group, setGroup] = useState('market');
  return <section className="function-lab" data-testid="function-lab">
    <header><h1 className="ds-h1">Лаборатория функций</h1><p className="ds-sub">Постройте кривые и сравните их при одном объёме.</p></header>
    <div className="lab-modes" aria-label="Модель">{[['market', 'Рынок'], ['firm', 'Фирма']].map(([key, label]) =>
      <Button key={key} variant={group === key ? 'primary' : 'secondary'} aria-pressed={group === key} onClick={() => setGroup(key)}>{label}</Button>)}</div>
    {['market', 'firm'].map((mode) => <div key={mode} hidden={group !== mode}><Workspace group={mode} /></div>)}
  </section>;
}
