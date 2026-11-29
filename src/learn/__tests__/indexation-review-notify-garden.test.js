/* Пункты владельца от 6 ноября 2026 и жалобы учеников — проверки правил (docs/mechanics.md). */
import { describe, it, expect } from 'vitest';

describe('индексация наград: каждый месяц — на инфляцию Лавки прошлого месяца', () => {
  it('в ноябре 2026 индекс 1; в декабре — инфляция ноября; в январе — ноября и декабря', async () => {
    const { rewardIndex, indexedOn, monthInflation, priceIndex, priceIndexCap } = await import('../rewards.js');
    expect(rewardIndex('2026-11-07')).toBe(1);
    expect(indexedOn(15, '2026-11-30')).toBe(15);
    const nov = monthInflation('2026-11'); const dec = monthInflation('2026-12');
    expect(nov).toBeGreaterThan(0);
    expect(rewardIndex('2026-12-01')).toBeCloseTo(Math.min(1 + nov, priceIndexCap()), 10);
    expect(rewardIndex('2027-01-15')).toBeCloseTo(Math.min((1 + nov) * (1 + dec), priceIndexCap()), 10);
    // индекс наград месяца — индекс цен прошлого месяца: награды отстают от цен ровно на месяц
    expect(rewardIndex('2027-03-10')).toBe(priceIndex('2027-02-01'));
    expect(indexedOn(200, '2027-01-15')).toBe(Math.round(200 * rewardIndex('2027-01-15')));
    // нули и отрицательное не трогаем; округление до целой монеты
    expect(indexedOn(0, '2027-06-01')).toBe(0);
    expect(Number.isInteger(indexedOn(13, '2027-06-01'))).toBe(true);
  });
  it('предел — тот же, что у цен: награды не обгоняют цены', async () => {
    const { rewardIndex, priceIndex } = await import('../rewards.js');
    for (const day of ['2027-06-01', '2028-01-01', '2030-12-31']) expect(rewardIndex(day)).toBeLessThanOrEqual(priceIndex(day));
  });
  it('выплаты вне урока (цель дня, серия, задания) — уже с индексацией', async () => {
    const { emptyLearn, dayOf } = await import('../../textbook/learn-state.js');
    const { settle, resetCoinGuard, goalCoins, indexed, STREAK_BONUS } = await import('../rewards.js');
    resetCoinGuard();
    const now = Date.UTC(2027, 1, 10, 12);
    const day = dayOf(now);
    const s = { ...emptyLearn(), minutes: { [day]: 30 }, done: { [day]: 2 }, xp: { [day]: 40 } };
    const { gains } = settle(s, {}, now);
    const goal = gains.find((g) => g.kind === 'goal');
    if (goal) expect(goal.coins).toBe(indexed(goalCoins(10), now));
    gains.forEach((g) => expect(Number.isInteger(g.coins)).toBe(true));
    // бонус серии 30 дней (200) в феврале 2027 — больше 200
    expect(indexed(STREAK_BONUS[3][1], now)).toBeGreaterThan(200);
  });
  it('сундук юнита, лига и забег: сумма по месяцу события, забрать позже — та же', async () => {
    const { emptyLearn } = await import('../../textbook/learn-state.js');
    const { openChest, chestCoins, indexedOn, balance } = await import('../rewards.js');
    const { weekPrize, placeCoins } = await import('../league.js');
    const { raceCoins } = await import('../friends.js');
    const now = Date.UTC(2027, 3, 2, 12);
    const unit = 'supply-demand';
    expect(balance(openChest(emptyLearn(), unit, now))).toBe(indexedOn(chestCoins(unit), '2027-04-02'));
    // неделя 2027-03-29 заканчивается в апреле — индекс апреля
    expect(weekPrize('silver', 1, '2027-03-29')).toBe(indexedOn(placeCoins('silver', 1), '2027-04-03'));
    expect(weekPrize('bronze', 1, '2026-11-02')).toBe(placeCoins('bronze', 1));
    const v = { result: 'won', end: '2027-01-20', my: 10 };
    expect(raceCoins(v)).toBe(indexedOn(40, '2027-01-20'));
    expect(raceCoins({ ...v, end: undefined })).toBe(40);
  });
});

describe('«Повторение» — и задания прошлых юнитов (пункт 5 от 06.11)', () => {
  const seeded = (seed) => { let x = seed * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; };
  it('в первом юните Пути прошлых нет; дальше — до трёх из прошлых юнитов, с меткой past', async () => {
    const { UNITS, UNIT_BY_ID, EXERCISES, buildLesson, PAST_IN_REVIEW } = await import('../course.js');
    const withLessons = UNITS.filter((u) => u.lessons.length);
    const first = withLessons[0].lessons.find((l) => l.kind === 'review');
    expect(buildLesson(first.id, seeded(1)).items.filter((it) => it.past)).toEqual([]);
    const later = withLessons.slice(1).map((u) => u.lessons.find((l) => l.kind === 'review')).filter(Boolean);
    expect(later.length).toBeGreaterThan(3);
    for (const rev of later) {
      const k = UNITS.findIndex((u) => u.id === rev.unitId);
      const before = new Set(UNITS.slice(0, k).map((u) => u.id));
      for (let s = 1; s <= 4; s += 1) {
        const { items } = buildLesson(rev.id, seeded(s));
        const past = items.filter((it) => it.past);
        expect(past.length, rev.id).toBe(PAST_IN_REVIEW);
        past.forEach((it) => { expect(before.has(it.past), `${rev.id}: ${it.past}`).toBe(true); expect(it.review).toBe(true); expect(EXERCISES[it.of || it.id] ? EXERCISES[it.of || it.id].unitId : it.past).not.toBe(rev.unitId); });
        // своих — по-прежнему большинство, урок не длиннее 15 заданий
        expect(items.length - past.length).toBeGreaterThanOrEqual(9);
        expect(items.length).toBeLessThanOrEqual(15);
      }
      expect(UNIT_BY_ID[rev.unitId]).toBeTruthy();
    }
  });
  it('ошибки прошлых юнитов — первыми; задания — с разных юнитов, пока хватает', async () => {
    const { UNITS, EXERCISES, pastForReview, PAST_IN_REVIEW } = await import('../course.js');
    const withLessons = UNITS.filter((u) => u.lessons.length);
    const unit = withLessons[3];
    const before = withLessons.slice(0, 3);
    const wrong = Object.values(EXERCISES).find((e) => e.unitId === before[1].id && e.kind === 'choice' && !e.diamond);
    for (let s = 1; s <= 5; s += 1) {
      const got = pastForReview(unit, seeded(s), { mistakes: [wrong.id] });
      expect(got).toHaveLength(PAST_IN_REVIEW);
      expect(got.map((e) => e.id)).toContain(wrong.id);
      expect(new Set(got.map((e) => e.unitId)).size).toBe(3);
    }
    // уже решённое прошлое — раньше невиденного
    const seenOne = Object.values(EXERCISES).find((e) => e.unitId === before[0].id && e.kind === 'choice' && !e.diamond);
    for (let s = 1; s <= 5; s += 1) expect(pastForReview(unit, seeded(s), { seen: { [seenOne.id]: 1 } }).map((e) => e.id)).toContain(seenOne.id);
  });
});

describe('уведомления: «Ранее» — последние три прочитанных (пункт 7 от 06.11)', () => {
  it('свежее сверху, не больше трёх; прошедшее событие остаётся снимком; новые и смахнутые — не в «Ранее»', async () => {
    const { earlierOf, EARLIER_MAX } = await import('../notify.js');
    const H = 3600000; const now = Date.UTC(2026, 10, 7, 12);
    const n = (id, h) => ({ id, kind: 'league', icon: 'trophy', tone: '#000', title: id, text: '', at: now - h * H, go: 'league' });
    // выпуск новостей 2 ноября — старый; обгон в лиге час назад — его в расчёте уже нет, он только в снимках
    const list = [n('news:nov02', 120), n('goal:today', 2), n('ripe:1', 5), n('lg-down', 0.5), n('streak:today', 0.2)];
    const history = [n('lg-pass:old', 1), n('news:nov02', 120)];
    const seen = { 'news:nov02': 1, 'goal:today': 1, 'ripe:1': 1, 'lg-down': 1 };
    const got = earlierOf(list, history, seen, { 'lg-down': 1 });
    expect(EARLIER_MAX).toBe(3);
    expect(got.map((x) => x.id)).toEqual(['lg-pass:old', 'goal:today', 'ripe:1']);
    // непрочитанное («Новые») в «Ранее» не попадает
    expect(got.some((x) => x.id === 'streak:today')).toBe(false);
  });
});

describe('уведомления: вчерашние напоминания о состоянии в «Ранее» не висят (пункт владельца 15.11)', () => {
  it('«Ошибки ждут повторения» — одно, сегодняшнее; вчерашний снимок с другим числом убран; ошибок нет — нет и его', async () => {
    const { earlierOf } = await import('../notify.js');
    const H = 3600000; const now = Date.UTC(2026, 10, 15, 14);
    const m = (day, n, h) => ({ id: `mistakes:${day}`, kind: 'path', icon: 'repeat', tone: '#000', title: 'Ошибки ждут повторения', text: `${n} упражнений из прошлых уроков`, at: now - h * H, go: 'tasks' });
    const chest = { id: 'chest:scarcity', kind: 'path', icon: 'chest', tone: '#000', title: 'Сундук ждёт', text: '', at: now - 30 * H, go: 'path' };
    const history = [m('2026-11-14', 7, 26), m('2026-11-15', 4, 2), chest];
    const seen = { 'mistakes:2026-11-14': 1, 'mistakes:2026-11-15': 1, 'chest:scarcity': 1 };
    const got = earlierOf([m('2026-11-15', 4, 2)], history, seen);
    expect(got.filter((x) => x.title === 'Ошибки ждут повторения').map((x) => x.id)).toEqual(['mistakes:2026-11-15']);
    // событие (сундук) остаётся снимком, как раньше
    expect(got.some((x) => x.id === 'chest:scarcity')).toBe(true);
    // ошибки разобраны — напоминания в «Ранее» больше нет
    expect(earlierOf([], history, seen).map((x) => x.id)).toEqual(['chest:scarcity']);
  });
});

describe('сад: дерево стоит прямо, пакетики семян целые (пункты владельца 15.11)', () => {
  it('денежное дерево не наклоняется; цветы — как раньше', async () => {
    const { plantLook } = await import('../garden.js');
    const ats = Array.from({ length: 40 }, (_, k) => 1700000000000 + k * 7919000);
    ats.forEach((at) => expect(plantLook(at, 'moneytree').tilt).toBe(0));
    expect(ats.some((at) => Math.abs(plantLook(at, 'peony').tilt) > 2)).toBe(true);
    expect(plantLook(ats[3], 'peony')).toEqual(plantLook(ats[3]));
  });
  it('пакетик дерева: дерево целиком в окошке, без стебелька цветка; семена — с контуром (видны и у орхидеи)', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const React = (await import('react')).default;
    const { SeedPacketArt } = await import('../../learn-garden.jsx');
    const tree = renderToStaticMarkup(React.createElement(SeedPacketArt, { id: 'moneytree' }));
    expect(tree).toContain('seed-packet-tree');
    expect(tree).not.toContain('M40 66 Q39 58 40 50'); // стебелёк цветка
    // окошко — y от 28 до 70: низ ствола (y = 76 в рисунке дерева) должен попасть внутрь
    const m = /translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/.exec(tree);
    expect(Number(m[2]) + 76 * Number(m[3])).toBeLessThanOrEqual(70);
    expect(Number(m[2]) + 17 * Number(m[3])).toBeGreaterThanOrEqual(28);
    const orchid = renderToStaticMarkup(React.createElement(SeedPacketArt, { id: 'orchid' }));
    expect((orchid.match(/class="gd-seed"[^>]*stroke="#6B4A22"/g) || []).length).toBe(5);
  });
});

describe('сад: денежное дерево растёт плавно (пункт владельца 28.11, п. 15)', () => {
  it('стебелёк тянется, деревце растёт целиком, листва — пучок за пучком, монеты — завязи, потом золотые', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const React = (await import('react')).default;
    const { PlantArt } = await import('../../learn-garden.jsx');
    const art = (t, stage) => renderToStaticMarkup(React.createElement(PlantArt, { id: 'moneytree', stage, t, pot: false }));
    expect(art(0.1, 'seed')).not.toContain('data-tree');
    // росток: два разных момента — разная высота стебля
    const s1 = art(0.18, 'sprout'); const s2 = art(0.32, 'sprout');
    expect(s1).toContain('data-tree="sprout"'); expect(s1).not.toBe(s2);
    // деревце: масштаб и число пучков листвы растут вместе с долей роста
    const scale = (h) => Number(/scale\(([\d.]+)\)/.exec(h)[1]);
    const leaves = (h) => Number(/data-leaves="(\d+)"/.exec(h)[1]);
    const ts = [0.4, 0.55, 0.7, 0.85, 0.95];
    const hs = ts.map((t) => art(t, t >= 0.6 ? 'bud' : 'sprout'));
    hs.slice(1).forEach((h, i) => { expect(scale(h)).toBeGreaterThan(scale(hs[i])); expect(leaves(h)).toBeGreaterThanOrEqual(leaves(hs[i])); });
    expect(leaves(hs[4])).toBeGreaterThan(leaves(hs[0]));
    // монет нет до последней четверти; потом — бледные завязи; созревшее — золотые «к»
    expect(hs[0]).not.toContain('data-coin');
    expect(hs[4]).toContain('data-coin="bud"'); expect(hs[4]).not.toContain('data-coin="ripe"');
    const ripe = art(1, 'bloom');
    expect(ripe).toContain('data-tree="ripe"');
    expect((ripe.match(/data-coin="ripe"/g) || []).length).toBe(6);
    // без доли (гербарий, пакетик) — по стадии: созревшее дерево с монетами
    expect(renderToStaticMarkup(React.createElement(PlantArt, { id: 'moneytree' }))).toContain('data-coin="ripe"');
  });
});

describe('сад: растения не одинаковые (пункт 12 от 06.11)', () => {
  it('рост 0,84–1,16, наклон до 5°, сторона — от момента посадки; у соседних — разные', async () => {
    const { plantLook } = await import('../garden.js');
    const t0 = Date.UTC(2026, 10, 6, 10);
    const looks = Array.from({ length: 30 }, (_, i) => plantLook(t0 + i * 61000));
    looks.forEach((l) => { expect(l.k).toBeGreaterThanOrEqual(0.84); expect(l.k).toBeLessThanOrEqual(1.16); expect(Math.abs(l.tilt)).toBeLessThanOrEqual(5); expect([-1, 1]).toContain(l.flip); });
    expect(plantLook(t0)).toEqual(plantLook(t0));
    expect(new Set(looks.map((l) => l.k)).size).toBeGreaterThan(15);
    expect(Math.max(...looks.map((l) => l.k)) - Math.min(...looks.map((l) => l.k))).toBeGreaterThan(0.2);
    expect(new Set(looks.map((l) => l.flip)).size).toBe(2);
  });
});

describe('график наценки: цена на спросе, выпуск — где MR = MC (жалоба mw4b87po «что за ужас с графиком»)', () => {
  it('при любом m точка цены лежит на спросе, MR = MC в выпуске; наценка растёт с m; m = 0 — цена = MC', async () => {
    const { powerModel, powerMc } = await import('../power-chart.js');
    let prev = -1;
    for (const m of [0, 0.12, 0.3, 0.5, 0.78, 1]) {
      const r = powerModel(m);
      expect(r.dem(r.q)).toBeCloseTo(r.p, 9);
      expect(r.mr(r.q)).toBeCloseTo(powerMc(r.q), 9);
      expect(r.markup).toBeGreaterThanOrEqual(0);
      expect(r.markup).toBeGreaterThan(prev);
      prev = r.markup;
      // все кривые — в пределах осей графика (Q до 12, P до 64)
      expect(r.q).toBeGreaterThan(0); expect(r.q).toBeLessThan(12); expect(r.a).toBeLessThanOrEqual(64);
    }
    expect(powerModel(0).markup).toBeCloseTo(0, 9);
    // в игре «Наценка» спрос никогда не горизонтален (m ≥ 0,12) — наценка есть всегда
    expect(powerModel(0.12).markup).toBeGreaterThan(2);
  });
});

describe('эфир «Слушай»: в репликах нет формул (жалоба mw4b5spn «нейронка плохо читает формулы»)', () => {
  it('реплики эфиров — живая речь: без $…$, «=», индексов и степеней', async () => {
    const { LESSONS } = await import('../course.js');
    const { plainText } = await import('../../textbook/content.js');
    const { voiceLines } = await import('../voice-lines.js');
    const lines = voiceLines(LESSONS, plainText, 'host');
    expect(lines.length).toBeGreaterThan(50);
    lines.forEach((l) => expect(l.text, `${l.lesson}: ${l.text}`).not.toMatch(/[$=^_]|\b[PQ]\s*[-+]/));
  });
});
