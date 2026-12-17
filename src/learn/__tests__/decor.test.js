/* Украшения урока: продаются дороже всего в лавке, но не дороже 70% заработка курса; надеваются
   в своё место «desk» и не попадают ни на Инфлю, ни в гардероб; физика каждой вещицы остаётся в
   полосе, успокаивается и засыпает (в покое — ни кадра), а ответ её будит. */
import { describe, it, expect } from 'vitest';
import { OUTFITS, OUTFIT_BY_ID, DESK_ITEMS, WARDROBE, RATE_MAX, courseIncome, shopDay, buy, setWear, outfitOf, deskOf, earn, ACHIEVEMENTS } from '../rewards.js';
import { emptyLearn, normalizeLearn, mergeLearn, dayOf } from '../../textbook/learn-state.js';
import { decorModel, decorStep, kick, DECOR_IDS, holdCradle, releaseCradle } from '../../learn-decor.jsx';

const T = Date.parse('2026-10-25T12:00:00Z');

describe('украшения урока в лавке', () => {
  it('четыре вещицы, у каждой подпись; дороже всего прочего, но не дороже 70% заработка курса по худшему курсу', () => {
    expect(DESK_ITEMS).toEqual(DECOR_IDS);
    const desk = DESK_ITEMS.map((id) => OUTFIT_BY_ID[id]);
    desk.forEach((o) => { expect(o.slot).toBe('desk'); expect(o.rare).toBe(true); expect(o.note, o.id).toBeTruthy(); });
    // дороже всех вещей Инфли (темы урока — своя полка)
    const others = Math.max(...WARDROBE.map((o) => o.crowns));
    desk.forEach((o) => expect(o.crowns, o.id).toBeGreaterThan(others));
    desk.forEach((o) => expect(Math.ceil(o.crowns * RATE_MAX), o.id).toBeLessThanOrEqual(0.7 * courseIncome().total));
  });
  it('своя витрина: вне зимнего сезона, не на витрине ювелира и не в гардеробе', () => {
    const day = dayOf(T);
    const t = shopDay(emptyLearn(), day);
    expect(t.desk).toEqual(DESK_ITEMS.filter((id) => id !== 'desk-baubles'));
    DESK_ITEMS.forEach((id) => { expect(t.rare).not.toContain(id); expect(t.showcase).not.toContain(id); });
    expect(WARDROBE.some((o) => o.slot === 'desk')).toBe(false);
    expect(WARDROBE.length + DESK_ITEMS.length + OUTFITS.filter((o) => o.slot === 'theme' || o.slot === 'record').length).toBe(OUTFITS.length);
  });
  it('покупка вешает вещицу в уроки, Инфля без изменений; снять и повесить — только купленное; печать «Коллекционер» — не за неё', () => {
    const rich = earn(emptyLearn(), 20000, null, T);
    const r = buy(rich, 'desk-cradle', T);
    expect(r.ok).toBe(true);
    expect(deskOf(r.s)).toBe('desk-cradle');
    expect(outfitOf(r.s)).toEqual(outfitOf(rich));
    expect(deskOf(setWear(r.s, 'desk', null, T))).toBe(null);
    expect(deskOf(setWear(r.s, 'desk', 'desk-mobile', T))).toBe('desk-cradle');
    expect(deskOf(setWear(r.s, 'hand', 'desk-cradle', T))).toBe('desk-cradle');
    expect(ACHIEVEMENTS.find((a) => a.id === 'rare').test(r.s)).toBe(false);
    expect(ACHIEVEMENTS.find((a) => a.id === 'rare').test(buy(rich, 'crown', T).s)).toBe(true);
  });
  it('надетое переживает нормализацию и слияние устройств', () => {
    const rich = earn(emptyLearn(), 20000, null, T);
    const s = normalizeLearn(buy(rich, 'desk-bunting', T).s);
    expect(deskOf(s)).toBe('desk-bunting');
    expect(deskOf(mergeLearn(normalizeLearn(rich), s))).toBe('desk-bunting');
  });
});

/* Модель живёт в кадрах по 1/60 с; энергия — то, что цикл анимации сравнивает с порогом 0,05:
   ниже порога 50 кадров подряд — засыпает. */
const settle = (m, H, frames = 60 * 40) => {
  let calm = 0; let k = 0;
  for (; k < frames && calm <= 50; k += 1) { m.t += 1 / 60; calm = decorStep(m, 1 / 60, H) < 0.05 ? calm + 1 : 0; }
  return calm > 50 ? k / 60 : Infinity;
};
const bounds = (m, H) => {
  if (m.kind === 'bunting') return m.pts.every((p) => p.y >= 0 && p.y + 19 <= H);
  if (m.kind === 'cradle') return m.balls.every((b) => m.top + Math.cos(b.a) * m.L + m.r <= H);
  return m.coins.every((c) => m.top + Math.cos(c.a) * (c.L + (c.ext || 0)) + 18 <= H);
};

describe('физика вещиц', () => {
  [[560, 48], [320, 48], [260, 64]].forEach(([W, H]) => DECOR_IDS.forEach((id) => {
    it(`${id} ${W}×${H}: в полосе, засыпает, ответ будит, снова засыпает`, () => {
      const m = decorModel(id, W, H);
      // колыбель качается дольше остальных — как настоящая
      const calmBy = id === 'desk-cradle' ? 45 : 25;
      const first = settle(m, H);
      expect(first, 'успокаивается сама').toBeLessThan(calmBy);
      expect(bounds(m, H)).toBe(true);
      kick(m, true);
      expect(decorStep(m, 1 / 60, H), 'верный ответ будит').toBeGreaterThan(0.05);
      let inside = true;
      for (let k = 0; k < 120; k += 1) { decorStep(m, 1 / 60, H); inside = inside && bounds(m, H); }
      expect(inside, 'не вылетает из полосы').toBe(true);
      expect(settle(m, H), 'после верного ответа').toBeLessThan(calmBy);
      kick(m, false);
      expect(decorStep(m, 1 / 60, H), 'ошибка — тоже').toBeGreaterThan(0.05);
      expect(settle(m, H), 'после ошибки').toBeLessThan(calmBy);
    });
  }));
  /* пункт владельца 16.11: «гирлянда флажков — слишком агрессивная физика». Взятый флажок раньше вставал под палец
     одним кадром (скачок 25 px), а струна хлестала соседей со скоростью до 800 px/с. */
  it('гирлянда живая, но мягкая: флажок тянется к руке плавно, соседи не хлещут, отпустили — покачивается и затихает за 2–5 с, верный ответ — трепет флажков', async () => {
    const { holdBunting, releaseBunting, BUNTING } = await import('../../learn-decor.jsx');
    const H = 56; const m = decorModel('desk-bunting', 700, H);
    settle(m, H);
    const q = m.pts[8]; const y0 = q.y; const x0 = q.x;
    holdBunting(q, x0 + 10, y0 + 25, H);
    let prev = m.pts.map((p) => [p.x, p.y]); let jump = 0; let fast = 0;
    for (let k = 0; k < 60; k += 1) {
      m.t += 1 / 60; decorStep(m, 1 / 60, H);
      m.pts.forEach((p, i) => { jump = Math.max(jump, Math.hypot(p.x - prev[i][0], p.y - prev[i][1])); fast = Math.max(fast, Math.hypot(p.vx, p.vy)); });
      prev = m.pts.map((p) => [p.x, p.y]);
    }
    expect(jump, 'за кадр — не больше 7 px').toBeLessThanOrEqual(7);
    expect(fast).toBeLessThanOrEqual(BUNTING.maxV);
    // через секунду флажок у руки (рука далеко — не дальше BUNTING.reach от места покоя)
    expect(Math.abs(q.y - Math.min(y0 + 25, q.ry + BUNTING.reach, H - 22))).toBeLessThan(2);
    releaseBunting(q);
    // пункт владельца 18.11: «теперь слишком скучная» — отпущенная гирлянда ещё покачивается, но затихает за 5 секунд
    const calm = settle(m, H);
    expect(calm).toBeGreaterThan(2); expect(calm).toBeLessThan(5);
    // верный ответ — заметное колыхание струны и трепет флажков, но не рывок
    kick(m, true);
    let off = 0; let flap = 0; const rest = m.pts.map((p) => p.y);
    for (let k = 0; k < 120; k += 1) {
      m.t += 1 / 60; decorStep(m, 1 / 60, H);
      m.pts.forEach((p, i) => { off = Math.max(off, Math.abs(p.y - rest[i])); });
      flap = Math.max(flap, ...m.flags.map((f) => Math.abs(f.a)));
    }
    expect(off).toBeGreaterThan(4); expect(off).toBeLessThan(14);
    expect(flap, 'флажки трепещут').toBeGreaterThan(0.12); expect(flap).toBeLessThan(0.9);
  });
  it('гирлянда в покое провисает посередине, а не лежит на дне полосы', () => {
    const H = 48; const m = decorModel('desk-bunting', 560, H);
    settle(m, H);
    const mid = m.pts[Math.floor(m.pts.length / 2)].y; const edge = m.pts[0].y;
    expect(mid - edge).toBeGreaterThan(6);
    expect(mid).toBeLessThan(H - 22);
  });
  it('колыбель: оттянутый крайний шарик передаёт удар — отлетает противоположный', () => {
    const H = 48; const m = decorModel('desk-cradle', 400, H);
    kick(m, true);
    // крайний шарик сначала плавно поднимается (0,4 с), потом падает и бьёт по ряду
    let far = 0;
    for (let k = 0; k < 70; k += 1) { decorStep(m, 1 / 60, H); far = Math.max(far, m.balls[4].a); }
    expect(far).toBeGreaterThan(0.3);
    expect(m.clicks).toBeGreaterThan(0);
  });
  it('колыбель затихает медленно: через 8 секунд ещё качается, через минуту — в покое', () => {
    const H = 48; const m = decorModel('desk-cradle', 400, H);
    kick(m, true);
    const swing = (sec) => { let top = 0; for (let k = 0; k < sec * 60; k += 1) { decorStep(m, 1 / 60, H); top = Math.max(top, ...m.balls.map((b) => Math.abs(b.a))); } return top; };
    swing(7);
    expect(swing(1)).toBeGreaterThan(0.1);
    swing(51);
    expect(swing(1)).toBeLessThan(0.02);
  });
  it('мобиле: закрученная монета раскручивается и в покое смотрит лицом', () => {
    const H = 48; const m = decorModel('desk-mobile', 400, H);
    kick(m, true);
    settle(m, H);
    m.coins.forEach((c) => expect(Math.cos(c.spin)).toBeGreaterThan(0.99));
  });
});

describe('колыбель: несколько шариков сразу', () => {
  it('взяли второй слева — подняты два; отпустили — справа вылетают два', async () => {
    const { holdCradle, cradleGroup, releaseCradle } = await import('../../learn-decor.jsx');
    const H = 48; const m = decorModel('desk-cradle', 400, H);
    expect(cradleGroup(m, 1, -1).group).toHaveLength(2);
    expect(cradleGroup(m, 3, 1).group).toHaveLength(2);
    expect(cradleGroup(m, 2, -1).group).toHaveLength(3);
    expect(cradleGroup(m, 2, 1).left).toBe(false);
    // в любую сторону: второй слева вправо толкает четыре, правый крайний влево — все пять
    expect(cradleGroup(m, 1, 1).group).toHaveLength(4);
    expect(cradleGroup(m, 4, -1).group).toHaveLength(5);
    expect(holdCradle(m, 1, -m.L * 0.6)).toBe(2);
    // держим — шарики долетают до руки
    for (let k = 0; k < 40; k += 1) decorStep(m, 1 / 60, H);
    expect(m.balls[0].a).toBeCloseTo(m.balls[1].a, 2);
    expect(m.balls[0].a).toBeLessThan(-0.3);
    releaseCradle(m);
    let out3 = 0; let out4 = 0;
    for (let k = 0; k < 45; k += 1) { decorStep(m, 1 / 60, H); out3 = Math.max(out3, m.balls[3].a); out4 = Math.max(out4, m.balls[4].a); }
    expect(out4).toBeGreaterThan(0.25);
    expect(out3).toBeGreaterThan(0.25);
  });

  it('оттянули крайний влево и повели вправо — остальные стоят, пока он до них не долетел (пункт владельца 15.11)', async () => {
    const { holdCradle, releaseCradle } = await import('../../learn-decor.jsx');
    const H = 170; const m = decorModel('desk-cradle', 400, H);
    expect(holdCradle(m, 0, -m.L * 0.5)).toBe(1);
    for (let k = 0; k < 60; k += 1) decorStep(m, 1 / 60, H);
    expect(m.balls[0].a).toBeLessThan(-0.4);
    // рука ушла вправо: в руке — только взятый шарик
    expect(holdCradle(m, 0, m.L * 0.4)).toBe(1);
    decorStep(m, 1 / 60, H); decorStep(m, 1 / 60, H);
    expect(m.balls[0].a).toBeLessThan(-0.2); // ещё далеко
    m.balls.slice(1).forEach((b) => { expect(b.a).toBe(0); expect(b.w).toBe(0); });
    // долетел — толкает всех перед собой
    for (let k = 0; k < 90; k += 1) decorStep(m, 1 / 60, H);
    m.balls.forEach((b) => expect(b.a).toBeGreaterThan(0.25));
    releaseCradle(m);
    expect(m.hold).toBeNull();
  });

  it('правый крайний толкнули влево — уходят все пять, отпустили — качаются все вместе', async () => {
    const { holdCradle, releaseCradle } = await import('../../learn-decor.jsx');
    const H = 48; const m = decorModel('desk-cradle', 400, H);
    expect(holdCradle(m, 4, -m.L * 0.5)).toBe(5);
    for (let k = 0; k < 40; k += 1) decorStep(m, 1 / 60, H);
    m.balls.forEach((b) => expect(b.a).toBeLessThan(-0.3));
    releaseCradle(m);
    const seen = m.balls.map(() => 0);
    for (let k = 0; k < 30; k += 1) { decorStep(m, 1 / 60, H); m.balls.forEach((b, i) => { seen[i] = Math.max(seen[i], Math.abs(b.w)); }); }
    seen.forEach((w) => expect(w).toBeGreaterThan(1));
  });
});

// пункт владельца 09.11: «чтобы ты тянул шарик и он не моментально оказывался где мышка, а летел к тебе»
describe('колыбель: шарик летит к руке, а не прыгает под курсор', () => {
  it('взяли и потянули — шарик разгоняется и догоняет руку без рывка, без заметного перелёта', async () => {
    const { holdCradle, CRADLE_MAX } = await import('../../learn-decor.jsx');
    const H = 120; const m = decorModel('desk-cradle', 300, H);
    settle(m, H);
    holdCradle(m, 0, -m.L * 0.5);
    const target = Math.asin(-0.5);
    // сразу после «взяли» шарик ещё на месте — под руку он не перескочил
    expect(Math.abs(m.balls[0].a)).toBeLessThan(0.01);
    const path = [];
    for (let k = 0; k < 60; k += 1) { decorStep(m, 1 / 60, H); path.push(m.balls[0].a); }
    // летит: за кадр — понемногу, за первые 50 мс — меньше половины пути, за полсекунды — почти у руки
    for (let k = 1; k < path.length; k += 1) expect(Math.abs(path[k] - path[k - 1]), `кадр ${k}`).toBeLessThan(0.09);
    expect(Math.abs(path[2])).toBeLessThan(Math.abs(target) / 2);
    expect(Math.abs(path[30] - target)).toBeLessThan(0.05);
    // перелёт за руку — едва заметный, и не дальше предела рамы
    expect(Math.min(...path)).toBeGreaterThan(target - 0.03);
    path.forEach((a) => expect(Math.abs(a)).toBeLessThanOrEqual(CRADLE_MAX + 1e-9));
  });
  it('отпустили на лету — шарик уходит со своей скоростью; держали неподвижно — просто падает', async () => {
    const { holdCradle, releaseCradle, CRADLE_PULL } = await import('../../learn-decor.jsx');
    const H = 120; const m = decorModel('desk-cradle', 300, H);
    settle(m, H);
    holdCradle(m, 0, -m.L * 0.6);
    for (let k = 0; k < 4; k += 1) decorStep(m, 1 / 60, H);
    const w = m.balls[0].w;
    expect(w).toBeLessThan(-0.5);
    releaseCradle(m);
    expect(m.balls[0].w).toBe(Math.max(-CRADLE_PULL.maxW, w));
    expect(m.balls[0].drag).toBe(false);
    const n = decorModel('desk-cradle', 300, H);
    settle(n, H);
    holdCradle(n, 0, -n.L * 0.5);
    for (let k = 0; k < 90; k += 1) decorStep(n, 1 / 60, H);
    releaseCradle(n);
    expect(Math.abs(n.balls[0].w)).toBeLessThan(0.2);
  });
});

describe('колыбель на подставке: плавный подъём и предел размаха (docs/mechanics.md)', () => {
  it('верный ответ — шарик поднимается плавно, а не перескакивает наверх', async () => {
    const { CRADLE_LIFT } = await import('../../learn-decor.jsx');
    const H = 120; const m = decorModel('desk-cradle', 200, H);
    kick(m, true);
    const path = [];
    for (let k = 0; k < 30; k += 1) { decorStep(m, 1 / 60, H); path.push(m.balls[0].a); }
    expect(Math.abs(path[0])).toBeLessThan(0.15);
    for (let k = 1; k < 22; k += 1) expect(Math.abs(path[k] - path[k - 1]), `кадр ${k}`).toBeLessThan(0.12);
    expect(Math.min(...path)).toBeLessThan(CRADLE_LIFT.to + 0.05);
  });
  it('как ни взмахни — шарики остаются на холсте подставки', async () => {
    const { holdCradle, cradleWidth, CRADLE_MAX } = await import('../../learn-decor.jsx');
    [[120], [170]].forEach(([H]) => {
      const W = cradleWidth(H); const m = decorModel('desk-cradle', W, H);
      holdCradle(m, 0, -500);
      expect(Math.abs(m.balls[0].a)).toBeLessThanOrEqual(CRADLE_MAX + 1e-9);
      // взмах с предельной скоростью руки
      m.balls.forEach((b) => { if (b.drag) b.w = -7; b.drag = false; b.pull = null; });
      for (let k = 0; k < 600; k += 1) {
        decorStep(m, 1 / 60, H);
        m.balls.forEach((b) => {
          const x = b.ax + Math.sin(b.a) * m.L; const y = m.top + Math.cos(b.a) * m.L;
          expect(x - m.r).toBeGreaterThanOrEqual(0); expect(x + m.r).toBeLessThanOrEqual(W);
          expect(y + m.r).toBeLessThanOrEqual(H); expect(Math.abs(b.a)).toBeLessThanOrEqual(CRADLE_MAX + 1e-9);
        });
      }
    });
  });
});

describe('подставка колыбели: место на экране', () => {
  it('по умолчанию — справа от урока на ПК, справа внизу на телефоне; всегда целиком на экране', async () => {
    const { defaultStand, clampStand } = await import('../../learn-decor.jsx');
    const pc = { w: 276, h: 202 }; const ph = { w: 206, h: 152 };
    const a = defaultStand(pc, 1440, 900);
    expect(a.x).toBeGreaterThanOrEqual(720 + 300);
    expect(a.x + pc.w).toBeLessThanOrEqual(1440);
    const b = defaultStand(ph, 360, 740);
    expect(b.x + ph.w).toBeLessThanOrEqual(360);
    expect(b.y).toBeGreaterThan(740 / 2);
    expect(clampStand({ x: 5000, y: -300 }, ph, 360, 740)).toEqual({ x: 360 - ph.w - 4, y: 4 });
  });
});

/* пункт владельца 28.11, п. 7: «мобиле из монет и колыбель нельзя дёргать вверх и вниз, только влево и вправо» */
describe('вещицы — и по вертикали', () => {
  it('мобиле: монету потянули вниз — нить растянулась и пружинит назад, вверх — провисла и падает обратно; из полосы не выходит', () => {
    const H = 64; const m = decorModel('desk-mobile', 320, H);
    const c = m.coins.reduce((a, b) => (b.L < a.L ? b : a));
    c.ext = 6; c.ev = 0;
    let crossed = false; let inside = true;
    for (let k = 0; k < 120; k += 1) { decorStep(m, 1 / 60, H); crossed = crossed || c.ext < 0; inside = inside && m.top + Math.cos(c.a) * (c.L + c.ext) + 18 <= H; }
    expect(crossed, 'отпущенная монета подпрыгнула выше покоя').toBe(true);
    expect(inside).toBe(true);
    c.ext = -Math.min(6, c.L - 6); c.ev = 0;
    expect(settle(m, H), 'успокаивается').toBeLessThan(25);
    expect(Math.abs(c.ext)).toBeLessThan(0.3);
  });
  it('колыбель: шарик подняли выше дуги — нить провисла; отпустили — падает, нить натягивается, дальше качается', () => {
    const H = 170; const m = decorModel('desk-cradle', 400, H);
    const b = m.balls[0];
    // рука — левее и выше: на трети длины нити от подвеса
    holdCradle(m, 0, -m.L * 0.4, m.L * 0.45);
    for (let k = 0; k < 40; k += 1) decorStep(m, 1 / 60, H);
    expect(b.rr).toBeLessThan(m.L * 0.9);
    releaseCradle(m);
    expect(b.fly).toBeTruthy();
    let taut = false;
    for (let k = 0; k < 120 && !taut; k += 1) { decorStep(m, 1 / 60, H); taut = !b.fly; }
    expect(taut, 'нить натянулась').toBe(true);
    expect(b.rr).toBe(m.L);
    expect(settle(m, H)).toBeLessThan(45);
  });
});
