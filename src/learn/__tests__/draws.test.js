/* «Нарисуй сам» (docs/mechanics.md): задания построены на тех же элементах графика, что и «Разбор графика»;
   верный ответ засчитывается, неверный — нет; правильный ответ, который показывают после второй ошибки,
   сам проходит проверку. */
import { describe, it, expect } from 'vitest';
import { DRAWS, DRAW_BY_UNIT, DRAW_XP, checkTask, solveTask, snapTo, drawScene, taskTarget, drawTour, previewCurve } from '../draws.js';
import { CHARTS } from '../../textbook/charts.js';
import { UNIT_BY_ID, pathState } from '../course.js';
import { unitStops, extraLocks } from '../stops.js';
import { emptyLearn, markDraw } from '../../textbook/learn-state.js';
import { courseLevel } from '../grade.js';

describe('«Нарисуй сам»: содержание', () => {
  it('в каждом юните Пути — по уроку (правило «четыре особых урока»); опыт 15', () => {
    const units = Object.values(UNIT_BY_ID).filter((u) => u.lessons.length).map((u) => u.id).sort();
    expect(DRAWS.map((d) => d.unitId).sort()).toEqual(units);
    expect(DRAW_XP).toBe(15);
    DRAWS.forEach((d) => { expect(UNIT_BY_ID[d.unitId], d.id).toBeTruthy(); expect(CHARTS[d.chart], d.id).toBeTruthy(); expect(DRAW_BY_UNIT[d.unitId]).toBe(d); });
  });
  it('каждое задание ссылается на существующий элемент графика, у каждого — условие, подсказка и итог', () => {
    DRAWS.forEach((d) => d.tasks.forEach((t, i) => {
      const id = `${d.id}#${i}`;
      expect(t.text && t.hint && t.done, id).toBeTruthy();
      expect(d.grid, d.id).toHaveLength(2);
      const sc = drawScene(d, t.values || {});
      if (t.do === 'line' || t.do === 'shift') expect(sc.curves.some((c) => c.id === t.el), id).toBe(true);
      if (t.do === 'point') expect(taskTarget(d, t), id).toBeTruthy();
      // таблица: строки — на своей кривой (её и проводят через точки ученика), столбцов — два
      if (t.do === 'points') {
        expect(t.cols, id).toHaveLength(2); expect(t.at.length, id).toBeGreaterThanOrEqual(2);
        t.at.slice(1).forEach((q) => expect(checkTask(d, { do: 'line', el: t.el, values: t.values }, { a: t.at[0], b: q }).ok, `${id} ${q.x}; ${q.y}`).toBe(true));
      }
      if (t.do === 'area') expect((sc.polys || []).some((p) => `poly:${p.label}` === t.el) || /^rect:\d$/.test(t.el), id).toBe(true);
      if (t.do === 'shift') { const c = CHARTS[d.chart].controls(d.attrs).find((x) => x.id === t.control); expect(c, id).toBeTruthy(); expect(t.target).toBeGreaterThanOrEqual(c.min); expect(t.target).toBeLessThanOrEqual(c.max); }
    }));
  });
  it('числа из условий лежат на своих линиях (две точки из текста засчитываются)', () => {
    const pairs = { 'draw-cournot': [[[40, 10], [10, 70]], [[10, 40], [70, 10]]], 'draw-sd': [[[20, 40], [80, 10]], [[20, 10], [100, 30]]], 'draw-labor': [[[100, 200], [200, 100]], [[40, 100], [140, 200]]], 'draw-monopoly': [[[20, 80], [60, 40]], [[20, 60], [40, 20]]],
      'draw-revenue': [[[10, 800], [20, 1200]], [[30, 1200], [40, 800]]], 'draw-tax': [[[20, 40], [80, 10]], [[20, 10], [100, 30]]],
      'draw-money': [[[10, 5.5], [20, 3.7]]], 'draw-inflation': [[[1, 108], [5, 147]], [[1, 110], [5, 161]]], 'draw-budget': [[[0, 120], [60, 0]]],
      'draw-product': [[[2, 20], [6, 108]]], 'draw-costs': [[[2, 8], [5, 35]]], 'draw-moncomp': [[[16, 90], [26, 60]], [[10, 78], [20, 18]]], 'draw-household': [[[0, 1000], [10, 1000]]],
      'draw-prices': [[[0, 0], [5, 6000]], [[0, 1500], [10, 10500]]],
      'draw-business': [[[0, 0], [50, 3000]], [[0, 1200], [80, 2800]]] };
    DRAWS.forEach((d) => {
      const lines = d.tasks.filter((t) => t.do === 'line');
      lines.forEach((t, k) => { const [a, b] = pairs[d.id][k]; expect(checkTask(d, t, { a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] } }).ok, `${d.id} ${t.el}`).toBe(true); });
    });
  });
  it('итоги в тексте совпадают с графиком: равновесия 60/20 → 80/25, 120/180 → 150/150, монополист 40 по 60', () => {
    const sd = DRAWS[0]; expect(taskTarget(sd, sd.tasks[2])).toEqual({ x: 60, y: 20 }); expect(taskTarget(sd, sd.tasks[4])).toEqual({ x: 80, y: 25 });
    const lb = DRAWS[1]; expect(taskTarget(lb, lb.tasks[2])).toEqual({ x: 120, y: 180 }); expect(taskTarget(lb, lb.tasks[4])).toEqual({ x: 150, y: 150 });
    const mo = DRAWS[2]; expect(taskTarget(mo, mo.tasks[3])).toEqual({ x: 40, y: 60 });
    // новые: числа из итогов — с графика
    const by = Object.fromEntries(DRAWS.map((d) => [d.id, d]));
    const at = (id, i) => { const d = by[id]; const p = taskTarget(d, d.tasks[i]); return [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100]; };
    expect(at('draw-ppf', 1)).toEqual([60, 80]); expect(Math.round(at('draw-ppf', 4)[1])).toBe(89);
    expect(at('draw-revenue', 2)).toEqual([25, 1250]); expect(at('draw-revenue', 3)).toEqual([35, 1050]);
    expect(at('draw-tax', 2)).toEqual([60, 20]); expect(at('draw-tax', 4)).toEqual([52, 24]);
    expect(at('draw-money', 1)).toEqual([15, 4.4]); expect(at('draw-money', 2)).toEqual([20, 3.67]); expect(at('draw-money', 3)).toEqual([15, 2.89]);
    expect(at('draw-inflation', 2)).toEqual([5, 146.93]); expect(at('draw-inflation', 3)).toEqual([5, 176.23]);
    expect(at('draw-budget', 3)).toEqual([40, 0]); expect(at('draw-budget', 4)).toEqual([0, 150]);
    expect(at('draw-product', 1)).toEqual([4, 64]); expect(at('draw-product', 3)).toEqual([4, 80]);
    expect(at('draw-costs', 1)).toEqual([3, 11]); expect(at('draw-costs', 2)).toEqual([5, 35]);
    expect(at('draw-moncomp', 3)).toEqual([16, 90]); expect(at('draw-moncomp', 6)).toEqual([10, 60]);
    // «Сберкасса»: через десять лет под 10% — 2593,74 (в тексте задания — «около 2594»)
    expect(at('draw-household', 2)).toEqual([10, 2593.74]);
    // «Цены и покупки»: где одинаково — 5 кг за 6000, после подорожания доставки до 2100 — 7 кг за 8400
    expect(at('draw-prices', 2)).toEqual([5, 6000]); expect(at('draw-prices', 3)).toEqual([7, 8400]);
  });
});

describe('«Нарисуй сам»: проверка', () => {
  it('правильный ответ (его показывают после второй ошибки) проходит проверку и стоит на сетке', () => {
    DRAWS.forEach((d) => d.tasks.forEach((t, i) => {
      const s = solveTask(d, t);
      expect(checkTask(d, t, s).ok, `${d.id}#${i}`).toBe(true);
      const snapped = s.p ? { p: snapTo(d, s.p) } : s.a ? { a: snapTo(d, s.a), b: snapTo(d, s.b) } : s.ps ? { ps: s.ps.map((q) => snapTo(d, q)) } : s;
      expect(checkTask(d, t, snapped).ok, `${d.id}#${i} на сетке`).toBe(true);
    }));
  });
  it('неверное не засчитывается: точка далеко, линия не та, сдвиг не туда или не на столько, площадь не та', () => {
    const sd = DRAWS[0];
    expect(checkTask(sd, sd.tasks[0], { a: { x: 20, y: 10 }, b: { x: 100, y: 30 } }).ok).toBe(false);
    expect(checkTask(sd, sd.tasks[0], { a: { x: 20, y: 40 }, b: { x: 25, y: 37.5 } }).why).toMatch(/близко/);
    expect(checkTask(sd, sd.tasks[2], { p: { x: 80, y: 25 } }).ok).toBe(false);
    expect(checkTask(sd, sd.tasks[3], { v: -30 }).why).toMatch(/сторону/);
    expect(checkTask(sd, sd.tasks[3], { v: 10 }).why).toMatch(/маловат/);
    expect(checkTask(sd, sd.tasks[3], { v: 30 }).ok).toBe(true);
    const mo = DRAWS[2];
    expect(checkTask(mo, mo.tasks[4], { p: { x: 20, y: 40 } }).ok).toBe(false);
  });
  it('КПВ — по таблице (жалоба ученика 08.11): две крайние точки — мало, средняя на прямой — не там, порядок любой', () => {
    const d = DRAWS.find((x) => x.id === 'draw-ppf'); const t = d.tasks[0];
    expect(t.do).toBe('points');
    const P = (x, y) => ({ x, y });
    expect(checkTask(d, t, { ps: [P(100, 0), P(0, 100)] }).why).toMatch(/все строки/);
    // средняя точка на прямой между концами — КПВ так не выглядит
    expect(checkTask(d, t, { ps: [P(0, 100), P(80, 20), P(100, 0)] }).why).toMatch(/Одна точка/);
    // одна точка не закрывает две строки
    expect(checkTask(d, t, { ps: [P(0, 100), P(0, 100), P(100, 0)] }).ok).toBe(false);
    expect(checkTask(d, t, { ps: [P(20, 20), P(40, 40), P(60, 140)] }).why).toMatch(/Ни одна/);
    expect(checkTask(d, t, { ps: [P(100, 0), P(80, 60), P(0, 100)] }).ok).toBe(true);
  });
  it('«разбор» урока: шаг 0 — данное, дальше — по заданию на шаг', () => {
    DRAWS.forEach((d) => { const g = drawTour(d); expect(g.steps).toHaveLength(d.tasks.length + 1); expect(g.steps[0].add).toEqual(d.given); });
  });
});

describe('«Нарисуй сам» на дороге юнита', () => {
  it('остановка — сразу за «Разбором графика» (правило: в каждом юните есть оба)', () => {
    const order = (unitId) => unitStops(pathState(emptyLearn()).find((s) => s.course.id === unitId), emptyLearn()).map((x) => x.type);
    const sd = order('supply-demand'); expect(sd[sd.indexOf('graph') + 1]).toBe('draw');
    const cm = order('competition-monopoly'); expect(cm[cm.indexOf('graph') + 1]).toBe('draw');
    const lm = order('labor'); expect(lm.slice(0, 3)).toEqual(['lesson', 'graph', 'draw']);
  });
  it('следующий урок ждёт его, пройденное помнит прогресс и засчитывает в уровень знаний', () => {
    const unit = UNIT_BY_ID.labor;
    expect(extraLocks(unit, emptyLearn())[0].find((x) => x.type === 'draw')).toEqual({ type: 'draw', id: 'draw-labor', title: 'Рынок труда пекарей', done: false });
    const s = markDraw(emptyLearn(), 'draw-labor', 5);
    expect(s.draws).toEqual({ 'draw-labor': 5 });
    expect(markDraw(s, 'draw-labor', 9)).toBe(s);
    expect(extraLocks(unit, s)[0].find((x) => x.type === 'draw').done).toBe(true);
    expect(courseLevel(s).parts.extras - courseLevel(emptyLearn()).parts.extras).toBe(1);
  });
});

describe('«Нарисуй сам»: ровная сетка (08.11, вечер)', async () => {
  const { gridTicks } = await import('../../learn-graph.jsx');
  it('подписи осей — только на линиях сетки, не больше пяти промежутков', () => {
    expect(gridTicks(0, 160, 20)).toEqual([0, 40, 80, 120, 160]);
    DRAWS.forEach((d) => {
      const sc = drawScene(d, {});
      [[sc.xDomain, d.grid[0]], [sc.yDomain, d.grid[1]]].forEach(([[lo, hi], g]) => {
        const t = gridTicks(lo, hi, g);
        expect(t.length, d.id).toBeGreaterThanOrEqual(2);
        expect(t.length - 1, d.id).toBeLessThanOrEqual(5);
        t.forEach((v) => expect(Math.abs(v / g - Math.round(v / g)), `${d.id}: ${v}`).toBeLessThan(1e-6));
      });
    });
  });
});


/* жалоба ученика 16.11 (draw-household, шаг 4 из 4): «было бы прикольно её реально нарисовать» — область не нажимают,
   а закрашивают кистью */
describe('«Нарисуй сам»: закрасить область', () => {
  it('одного касания мало; закрашено больше половины и почти ничего снаружи — засчитано; чужая область — нет', async () => {
    const { paintCoverage, PAINT_MIN } = await import('../draws.js');
    let big = 0;
    for (const d of DRAWS) for (const t of d.tasks.filter((x) => x.do === 'area')) {
      const sol = solveTask(d, t);
      expect(sol.paint.length, `${d.id}`).toBeGreaterThan(1);
      expect(checkTask(d, t, sol).ok, `${d.id}: «как надо» засчитано`).toBe(true);
      expect(paintCoverage(d, t, sol.paint).inside, d.id).toBeGreaterThanOrEqual(PAINT_MIN);
      // одно касание в середине — мало: «закрасьте целиком» (если область больше самой кисти)
      const mid = [sol.paint[Math.floor(sol.paint.length / 2)]];
      if (paintCoverage(d, t, mid).inside < PAINT_MIN) expect(checkTask(d, t, { paint: mid }).why, `${d.id}: одно касание`).toMatch(/Закрашено \d+%/);
      // старый ответ касанием больше не принимается
      expect(checkTask(d, t, { p: sol.paint[0] }).ok).toBe(false);
      big += paintCoverage(d, t, mid).inside < PAINT_MIN ? 1 : 0;
    }
    // у большинства областей одного касания мало
    expect(big).toBeGreaterThanOrEqual(4);
    // проценты вклада: закрасили поле над линией вклада — «лишнее»/«не та область»
    const hh = DRAWS.find((x) => x.id === 'draw-household'); const t = hh.tasks.find((x) => x.do === 'area');
    const above = Array.from({ length: 30 }, (_, i) => ({ x: 1 + (i % 10) * 0.9, y: 5000 + Math.floor(i / 10) * 400 }));
    expect(checkTask(hh, t, { paint: above }).ok).toBe(false);
  });
});

// жалобы учеников 17–18.11 на «Разбор графика»: «очень странное движение» (graph-money, шаг 6) и «странная анимация закраски» (graph-tax)
describe('разбор графика: оси одни на весь урок', () => {
  it('у мультипликатора верх оси по шагам разный (ceil), а окно урока — одно и покрывает все шаги', async () => {
    const { lessonDomain } = await import('../../learn-graph.jsx');
    const { GRAPH_BY_ID, stepView } = await import('../graphs.js');
    const { CHARTS } = await import('../../textbook/charts.js');
    const g = GRAPH_BY_ID['graph-money']; const def = CHARTS[g.chart];
    const defaults = Object.fromEntries(def.controls(g.attrs).map((c) => [c.id, c.def]));
    const tops = g.steps.map((_, k) => def.build(g.attrs, { ...defaults, ...stepView(g, k).values }).yDomain[1]);
    expect(new Set(tops).size).toBeGreaterThan(1);
    const lock = lessonDomain(g, def, defaults);
    expect(lock.y[1]).toBe(Math.max(...tops));
    tops.forEach((t) => expect(t).toBeLessThanOrEqual(lock.y[1]));
  });
  it('область закрашивается проходом кисти (clip-path слева направо), а не растяжением снизу', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../../graph-stage.jsx', import.meta.url), 'utf8');
    expect(src).toMatch(/<polygon className="sweep"/);
    expect(src).toMatch(/@keyframes g-sweep \{ from \{ clip-path: inset\(0 100% 0 0\)/);
  });

  // жалобы 18.11 (draw-inflation): «две точки — пунктиром прямая, а не кривая, ведь тут сложный процент»; шаг 4 — «откуда я знать должен»
  it('пунктир через две точки — той же формы, что нужная кривая: на кривой — совпадает с ней, у прямой — прямой', () => {
    const d = DRAWS.find((q) => q.id === 'draw-inflation');
    const c = drawScene(d, {}).curves.find((q) => q.id === 'P');
    const fn = (x) => 100 * 1.08 ** x;
    const pv = previewCurve(c, { x: 1, y: fn(1) }, { x: 5, y: fn(5) }, [0, 5]);
    expect(pv.length).toBeGreaterThan(20);
    for (const q of pv) expect(q.y).toBeCloseTo(fn(q.x), 6);
    // мимо кривой — такая же выпуклая дуга, но ровно через точки ученика
    const off = previewCurve(c, { x: 1, y: 110 }, { x: 5, y: 150 }, [0, 5]);
    const at = (x) => off.reduce((b, q) => (Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b));
    expect(at(1).y).toBeCloseTo(110, 0); expect(at(5).y).toBeCloseTo(150, 0);
    const mid = at(3).y; expect(mid).toBeLessThan((110 + 150) / 2);   // выпукла вниз, как сложный процент
    // прямая (спрос) — пунктир рисует сам урок, прямой
    const sd = DRAWS.find((q) => q.id === 'draw-sd');
    expect(previewCurve(drawScene(sd, {}).curves.find((q) => q.id === 'D'), { x: 10, y: 50 }, { x: 40, y: 20 }, [0, 100])).toBe(null);
  });
  it('draw-inflation, шаг 4: в условии — как посчитать цену при 12% (цепочка умножений), в подсказке — последний шаг', () => {
    const t = DRAWS.find((q) => q.id === 'draw-inflation').tasks[3];
    expect(t.text).toContain('1,12'); expect(t.text).toContain('157,4');
    expect(t.hint).toContain('176');
    let x = 100; const chain = [];
    for (let k = 0; k < 4; k += 1) { x *= 1.12; chain.push(Math.round(x * 10) / 10); }
    expect(chain.map((v) => String(v).replace('.', ','))).toEqual(['112', '125,4', '140,5', '157,4']);
  });
});

/* алмаз (жалоба 29.11, draw-money: «точь-в-точь обычный урок»): свой график и свои шаги — src/learn/draw-gems.js */
describe('«Нарисуй сам» на алмаз', () => {
  it('у каждого урока — свой алмаз: другие исходные числа и другие условия', async () => {
    const { gemDraw } = await import('../draw-gems.js');
    DRAWS.forEach((d) => {
      const g = gemDraw(d);
      expect(g.gem, d.id).toBeTruthy();
      expect(JSON.stringify(g.attrs), d.id).not.toBe(JSON.stringify(d.attrs));
      expect(g.tasks.length, d.id).toBeGreaterThanOrEqual(4);
      g.tasks.forEach((t, i) => { expect(d.tasks.some((n) => n.text === t.text), `${d.id}#${i}`).toBe(false); expect(t.text && t.hint && t.done, `${d.id}#${i}`).toBeTruthy(); });
    });
  });
  it('каждый шаг алмаза ссылается на элемент своего графика и решается своим «как надо»', async () => {
    const { gemDraw } = await import('../draw-gems.js');
    DRAWS.forEach((d0) => {
      const d = gemDraw(d0);
      d.tasks.forEach((t, i) => {
        const id = `${d.id}/алмаз#${i}`;
        const sc = drawScene(d, t.values || {});
        if (t.do === 'line' || t.do === 'shift') expect(sc.curves.some((c) => c.id === t.el), id).toBe(true);
        if (t.do === 'point') expect(taskTarget(d, t), id).toBeTruthy();
        if (t.do === 'points') t.at.slice(1).forEach((q) => expect(checkTask(d, { do: 'line', el: t.el, values: t.values }, { a: t.at[0], b: q }).ok, `${id} ${q.x}; ${q.y}`).toBe(true));
        if (t.do === 'area') expect((sc.polys || []).some((p) => `poly:${p.label}` === t.el) || /^rect:\d$/.test(t.el), id).toBe(true);
        const s = solveTask(d, t);
        const ans = t.do === 'point' ? { p: s.p } : t.do === 'area' ? { paint: s.paint } : s;
        expect(checkTask(d, t, ans).ok, id).toBe(true);
      });
    });
  });
  it('точки из условий и подсказок алмаза лежат на своих линиях', async () => {
    const { gemDraw } = await import('../draw-gems.js');
    const pairs = { 'draw-cournot': [[[50, 20], [30, 60]], [[25, 40], [65, 20]]], 'draw-sd': [[[20, 50], [100, 10]], [[30, 20], [90, 40]]], 'draw-labor': [[[100, 260], [200, 160]], [[60, 100], [160, 200]]], 'draw-monopoly': [[[20, 100], [80, 40]], [[20, 80], [50, 20]]],
      'draw-revenue': [[[10, 1000], [20, 1600]], [[40, 1600], [50, 1000]]], 'draw-tax': [[[20, 50], [100, 10]], [[30, 20], [90, 40]]], 'draw-money': [[[15, 4.4], [40, 2.2]]],
      'draw-inflation': [[[1, 106], [5, 133.8]], [[1, 104], [5, 121.7]]], 'draw-budget': [[[0, 150], [50, 0]]], 'draw-product': [[[3, 40.5], [5, 87.5]]], 'draw-costs': [[[2, 8], [5, 35]]],
      'draw-moncomp': [[[14, 120], [30, 72]], [[10, 102], [20, 42]]], 'draw-household': [[[0, 2000], [10, 2000]]], 'draw-prices': [[[0, 0], [5, 5000]], [[0, 1200], [10, 9200]]],
      'draw-business': [[[0, 0], [40, 2000]], [[0, 1200], [80, 2000]]] };
    DRAWS.forEach((d0) => {
      const d = gemDraw(d0);
      d.tasks.filter((t) => t.do === 'line').forEach((t, k) => { const [a, b] = pairs[d.id][k]; expect(checkTask(d, t, { a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] } }).ok, `${d.id} ${t.el}`).toBe(true); });
    });
  });
});
