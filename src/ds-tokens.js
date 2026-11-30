/* ДИЗАЙН-СИСТЕМА ОБУЧЕНИЯ: токены. Чистый модуль без React — его читают и компоненты
   (src/ds.jsx), и тема приложения (THEMES.learn / learnDark в src/MacroSimulator.jsx), и
   тесты. Облик — светлый и живой (docs/world.md, «Цвета» и «Форма»): почти белый тёплый фон,
   белые карточки, у каждого юнита свой яркий тёплый цвет; шрифты — PT Sans (заголовки,
   кнопки, текст) и PT Mono (числа); PT Serif — только у газеты.

   Темы: paper — светлая (по умолчанию в обучении), ink — тёмная (по выбору в профиле).
   «Мир» задаёт те же переменные из своей игровой темы (worldTokens). */

export const DS_FONT = {
  serif: "'PT Serif','Iowan Old Style','Palatino Linotype',Georgia,serif",
  sans: "'PT Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif",
  mono: "'PT Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace",
};

// цвета темы: бумага, карточка, краска трёх насыщенностей, линейки, верно/неверно, золото
export const DS_THEMES = {
  paper: {
    isDark: false,
    paper: '#FFFAF3', card: '#FFFFFF', card2: '#FFF1E2', ink: '#26201C', ink2: '#5A5049', ink3: '#6E645B',
    rule: '#F1E4D3', rule2: '#E2CBAE', ok: '#147A45', okInk: '#13693A', okBg: '#E3F7EA', bad: '#BF3A2B', badInk: '#A3271A', badBg: '#FFE9E4', okBtn: '#147A45', badBtn: '#D13B1F',
    gold: '#9A6300', goldSoft: '#F4B740', sel: '#FFEAD6', selInk: '#8A3E08', selRule: '#F0883A', warmBtn: '#C2490B', blue: '#2A5FBF', shade: 'rgba(160,90,30,.14)', accent: '#C2490B',
  },
  ink: {
    isDark: true,
    paper: '#14181C', card: '#1C2227', card2: '#242B32', ink: '#EEE7D7', ink2: '#BDB5A5', ink3: '#A29A8B',
    rule: '#353D45', rule2: '#4D5660', ok: '#62B882', okInk: '#AEE3C1', okBg: '#1B3226', bad: '#E2806F', badInk: '#F4BCB2', badBg: '#3A221E', okBtn: '#2B7048', badBtn: '#A23E32',
    gold: '#D8B25A', goldSoft: '#B8964A', sel: '#3A2B1D', selInk: '#F2DCBC', selRule: '#C98A55', blue: '#8FB3E0', shade: 'rgba(0,0,0,.45)', accent: '#C98A55',
  },
};

// отступы, скругления, размеры шрифта — одна шкала на все экраны
export const DS_SPACE = [0, 4, 8, 12, 16, 24, 32];
export const DS_RADIUS = { s: 4, m: 8, l: 14 };
export const DS_SIZE = { xs: 12.5, s: 14, m: 16, l: 18, xl: 22, xxl: 28, hero: 34 };

/* Юниты — места на карте Инфляции, по порядку курса дорога идёт спиралью: из Мастерской
   по часовой вдоль берега, потом внутренним кольцом к центру — без пересечений. Цвет — как у купюры своего достоинства (белый текст
   на нём читается с контрастом не ниже 4.5:1), здание — гравюра (src/ds.jsx, Engraving),
   region — округ карты, at — точка места на карте (поле 1000×720 из src/lib/mapgeo.js). */
/* места по порядку Пути (юниты по уровням): дорога обходит страну спиралью, не пересекая себя — Начальный
   уровень по западному берегу с юга на север, Базовый по северному, Средний по восточному и южному,
   Продвинутый внутренним кольцом, Профессиональный в центре. На каждый уровень — пять мест (25 на карте):
   где юнитов уровня меньше пяти, остальные места ждут будущих юнитов (SOON_PLACES). */
export const PLACES = {
  scarcity: { place: 'Мастерская', building: 'workshop', color: '#4D7C0F', region: 'industry', at: [306, 576], note: 'хлеб или станки' },
  'supply-demand': { place: 'Рынок', building: 'market', color: '#C2490B', region: 'capital', at: [340, 232], note: 'кофе, мука и цены' },
  consumer: { place: 'Универмаг', building: 'store', color: '#B0198F', region: 'capital', at: [785, 300], note: 'выбор покупателя' },
  elasticity: { place: 'Кофейня', building: 'cafe', color: '#C21E56', region: 'agri', at: [440, 180], note: 'реакция на цену' },
  production: { place: 'Завод', building: 'factory', color: '#B25E00', region: 'industry', at: [660, 345], note: 'труд и капитал' },
  costs: { place: 'Пекарня', building: 'bakery', color: '#9A6300', region: 'agri', at: [715, 505], note: 'издержки и прибыль' },
  'competition-monopoly': { place: 'Биржа', building: 'exchange', color: '#C9372C', region: 'finance', at: [610, 590], note: 'конкуренция и монополия' },
  monopolistic: { place: 'Ярмарка', building: 'fair', color: '#9B2C8F', region: 'agri', at: [490, 615], note: 'похожие товары' },
  oligopoly: { place: 'Картель', building: 'factory', color: '#577A00', region: 'mining', at: [425, 530], note: 'несколько крупных' },
  // политология (проба для команды): на карте курса политологии — только оно, на месте «Мастерской»
  power: { place: 'Парламент', building: 'ministry', color: '#8C2337', region: 'capital', at: [306, 576], note: 'власть и государство' },
  labor: { place: 'Биржа труда', building: 'ministry', color: '#A9561A', region: 'industry', at: [212, 462], note: 'зарплаты и занятость' },
  household: { place: 'Сберкасса', building: 'savings', color: '#9E3D74', region: 'periphery', at: [190, 345], note: 'доход, расход и копилка' },
  prices: { place: 'Базар', building: 'arcade', color: '#B8562E', region: 'periphery', at: [200, 225], note: 'цены, скидки и покупки' },
  business: { place: 'Ларёк', building: 'kiosk', color: '#6B7A0A', region: 'periphery', at: [262, 118], note: 'выручка, расходы и прибыль' },
  'market-failures': { place: 'Порт', building: 'port', color: '#D13B1F', region: 'port', at: [585, 180], note: 'внешние эффекты и налоги' },
  gdp: { place: 'Статуправление', building: 'tower', color: '#A65A00', region: 'capital', at: [330, 445], note: 'как считают ВВП' },
  'money-banks': { place: 'Банк', building: 'bank', color: '#8F6A00', region: 'finance', at: [690, 215], note: 'деньги и кредит' },
  inflation: { place: 'Гастроном', building: 'grocery', color: '#C2304F', region: 'capital', at: [800, 175], note: 'цены и корзина' },
  'is-lm': { place: 'Казначейство', building: 'bank', color: '#7A7000', region: 'capital', at: [335, 345], note: 'ставка и выпуск' },
  'ad-as': { place: 'Промзона', building: 'factory', color: '#B83A1C', region: 'industry', at: [450, 290], note: 'спрос и предложение в целом' },
  phillips: { place: 'Профсоюз', building: 'ministry', color: '#5E7E0E', region: 'industry', at: [590, 290], note: 'инфляция и безработица' },
  policy: { place: 'Центробанк', building: 'bank', color: '#A3305E', region: 'capital', at: [620, 410], note: 'ставка и бюджет' },
  growth: { place: 'Электростанция', building: 'factory', color: '#BF4E14', region: 'port', at: [525, 470], note: 'модель Солоу' },
  'open-economy': { place: 'Таможня', building: 'port', color: '#A85A12', region: 'port', at: [430, 440], note: 'курс и торговля' },
  'public-debt': { place: 'Министерство', building: 'ministry', color: '#B3123F', region: 'capital', at: [440, 365], note: 'долг государства' },
  inequality: { place: 'Рабочий квартал', building: 'store', color: '#B0453A', region: 'periphery', at: [535, 370], note: 'доходы и бедность' },
};
// места под будущие юниты уровня — точки на дороге без названия, по порядку после юнитов уровня
export const SOON_PLACES = {};
export const placeOf = (unitId) => PLACES[unitId] || { place: 'Город', building: 'store', color: '#6B4357', region: 'capital', at: [496, 372], note: '' };
export const unitColor = (unitId) => placeOf(unitId).color;
/* Тёплая палитра (docs/world.md, «Цвета»): места юнитов, их кнопки и алмазный уровень — яркие
   тёплые цвета без бурых и коричневых. На каждом белый текст читается с контрастом не ниже
   4,5:1 (src/learn/__tests__/palette.test.js). */
export const WARM = {
  vermilion: '#D13B1F', tangerine: '#C2490B', amber: '#B25E00', gold: '#9A6300', leaf: '#4D7C0F', olive: '#577A00',
  raspberry: '#C21E56', rose: '#C2304F', fuchsia: '#B0198F', plum: '#9B2C8F', coral: '#C9372C', garnet: '#B3123F',
};
// алмазный уровень урока — малиновый гранат: камень, но из тёплой палитры
export const DIAMOND_COLOR = WARM.garnet;

// CSS-переменные темы: одна строка на корень экрана (ds-root)
export function tokenVars(t, accent) {
  return {
    '--ds-paper': t.paper, '--ds-card': t.card, '--ds-card2': t.card2, '--ds-ink': t.ink, '--ds-ink2': t.ink2, '--ds-ink3': t.ink3,
    '--ds-rule': t.rule, '--ds-rule2': t.rule2, '--ds-ok': t.ok, '--ds-ok-ink': t.okInk, '--ds-ok-bg': t.okBg,
    '--ds-bad': t.bad, '--ds-bad-ink': t.badInk, '--ds-bad-bg': t.badBg, '--ds-ok-btn': t.okBtn || t.ok, '--ds-bad-btn': t.badBtn || t.bad, '--ds-gold': t.gold, '--ds-gold-soft': t.goldSoft, '--ds-blue': t.blue || t.selRule,
    '--ds-sel': t.sel, '--ds-sel-ink': t.selInk, '--ds-sel-rule': t.selRule, '--ds-warm-btn': t.warmBtn || t.selInk, '--ds-shade': t.shade, '--u': accent || t.accent,
    // заголовки и кнопки — PT Sans; засечки — только у газеты «Вестник» (--ds-news)
    '--ds-head': DS_FONT.sans, '--ds-news': DS_FONT.serif, '--ds-sans': DS_FONT.sans, '--ds-mono': DS_FONT.mono,
    colorScheme: t.isDark ? 'dark' : 'light',
  };
}
// «Мир» — те же переменные из тёмной игровой темы (COLOR), чтобы компоненты были одни
export const worldTokens = (C) => ({
  isDark: C.isDark !== false, paper: C.bg, card: C.panel, card2: C.panelAlt || C.panel, ink: C.text, ink2: C.muted, ink3: C.faint,
  rule: C.border, rule2: C.borderStrong || C.border, ok: C.teal, okInk: C.text, okBg: C.tealDim || C.panelAlt, bad: C.rust, badInk: C.text, badBg: C.rustDim || C.panelAlt,
  gold: C.gold, goldSoft: C.goldSoft, sel: C.sel || C.panelAlt, selInk: C.selText || C.text, selRule: C.selBorder || C.gold, shade: 'rgba(0,0,0,.4)', accent: C.gold,
});

/* Тема обучения в понятиях игровой темы (COLOR): учебник-справочник и упражнения берут
   цвета отсюда, поэтому они те же, что у компонентов дизайн-системы. */
export const appColors = (t) => ({
  bg: t.paper, bgVignette: t.paper, panel: t.card, panelAlt: t.card2, panelRaised: t.card,
  border: t.rule, borderStrong: t.rule2, hairline: t.rule,
  text: t.ink, muted: t.ink2, faint: t.ink3,
  paper: t.card2, paperText: t.ink, paperMuted: t.ink2, paperRule: t.rule2,
  gold: t.gold, goldSoft: t.gold, goldDim: `color-mix(in srgb, ${t.gold} 16%, transparent)`, ink: t.isDark ? '#0E1114' : '#1C2125',
  teal: t.ok, tealDim: t.okBg, rust: t.bad, rustDim: t.badBg,
  // выбранное — в тёплой гамме бумаги (не синим); синий остаётся только для линий графиков
  blue: t.blue || t.selRule, blueDim: `color-mix(in srgb, ${t.blue || t.selRule} 14%, ${t.card})`, sel: t.sel, selText: t.selInk, selBorder: t.selRule,
});

/* Настройки обучения на устройстве: тёмная тема (по умолчанию светлая), музыка (по
   умолчанию выключена — в обучении нужна тишина), звуки ответов (по умолчанию включены).
   В «Мире» музыка своя и играет как раньше. */
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* приватный режим */ } },
};
export const learnDark = () => store.get('ems-learn-dark') === '1';
/* Оформление «Мира» запоминается на устройстве (ems-world-theme). Пока его не выбирали, «Мир»
   следует ночной теме из настроек: тёмная — «Ночная канцелярия», светлая — «Дневная». Смена
   темы в настройках переводит и «Мир», если выбранное там оформление другой яркости. */
const WORLD_LIGHT = ['chamber'];
const WORLD_IDS = ['ink', 'slate', 'chamber', 'contrast'];
export const worldThemeId = () => {
  const id = store.get('ems-world-theme');
  if (WORLD_IDS.includes(id)) return id;
  return learnDark() ? 'ink' : 'chamber';
};
export const setWorldTheme = (id) => store.set('ems-world-theme', WORLD_IDS.includes(id) ? id : null);
export const setLearnDark = (on) => {
  store.set('ems-learn-dark', on ? '1' : null);
  const w = store.get('ems-world-theme');
  if (w && WORLD_LIGHT.includes(w) === !!on) store.set('ems-world-theme', null);
};
export const learnThemeId = () => (learnDark() ? 'learnDark' : 'learn');
export const dsThemeId = () => (learnDark() ? 'ink' : 'paper');
export const learnMusic = () => store.get('ems-learn-music') === '1';
// «Забег с другом?» после урока: «Больше не показывать» (пункт владельца 18.11) — вернуть можно в настройках
export const raceOffersOn = () => store.get('ems-race-offer-off') !== '1';
export const setRaceOffersOn = (on) => store.set('ems-race-offer-off', on ? null : '1');
export const setLearnMusic = (on) => store.set('ems-learn-music', on ? '1' : null);
/* музыка обучения на паузе: какая пьеса и на какой секунде (ems-music-paused) — чтобы после ухода с сайта плашка вернулась
   «на паузе» с той же пьесой, а «Играть» продолжило с того же места. «×» и выключение в настройках стирают её */
export const musicPaused = () => { try { const v = JSON.parse(store.get('ems-music-paused') || 'null'); return v && typeof v.id === 'string' ? v : null; } catch { return null; } };
export const setMusicPaused = (st) => store.set('ems-music-paused', st && st.id ? JSON.stringify({ id: st.id, offset: Math.max(0, Math.round((st.offset || 0) * 10) / 10) }) : null);
export const learnSfx = () => store.get('ems-learn-sfx') !== '0';
export const setLearnSfx = (on) => store.set('ems-learn-sfx', on ? null : '0');
// звук «Мира»: выключенная музыка (и звуки, громкость) остаётся выключенной после перезагрузки.
// Музыка по умолчанию выключена — и в «Мире», и в обучении: её включают сами (пункт владельца 16.11). Включённая — '1';
// прежнее «выключено» ('0') и отсутствие записи — выключено.
export const worldMusic = () => store.get('ems-world-music') === '1';
export const setWorldMusic = (on) => store.set('ems-world-music', on ? '1' : null);
// цвет настроения музыки — обложка проигрывателя и мини-плашка музыки
export const MOOD_TINT = { records: '#C9A43A', calm: '#3E7C6B', boom: '#C2780B', slump: '#4D5D86', stag: '#8A6A3C', crisis: '#B03A2E', frost: '#3E86A8', war: '#6B4A3A',
  campaign: '#B0466B', stabilization: '#3F6E9E', authoritarian: '#5B4A7A', totalitarian: '#4A4A4A', wave: '#6A5AC0' };
/* лайки пьес (docs/mechanics.md, «Музыка: „Волна“»): «Волна» ставит их чаще; помнит устройство */
export const musicLikes = () => { try { const v = JSON.parse(store.get('ems-music-likes') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 200) : []; } catch { return []; } };
/* дизлайки (пункт владельца 21.11, п. 3: «нужна кнопка дизлайка»): «Волна» эти пьесы не ставит; лайк и дизлайк одной пьесы
   не уживаются — новый снимает прежний. Помнит устройство (ems-music-dislikes) */
const readList = (k) => { try { const v = JSON.parse(store.get(k) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 200) : []; } catch { return []; } };
const writeList = (k, v) => store.set(k, v.length ? JSON.stringify(v) : null);
export const musicDislikes = () => readList('ems-music-dislikes');
export const toggleMusicLike = (id) => {
  const cur = musicLikes(); const on = !cur.includes(id); const next = on ? [...cur, id] : cur.filter((x) => x !== id);
  writeList('ems-music-likes', next);
  if (on) writeList('ems-music-dislikes', musicDislikes().filter((x) => x !== id));
  return next;
};
export const toggleMusicDislike = (id) => {
  const cur = musicDislikes(); const on = !cur.includes(id); const next = on ? [...cur, id] : cur.filter((x) => x !== id);
  writeList('ems-music-dislikes', next);
  if (on) writeList('ems-music-likes', musicLikes().filter((x) => x !== id));
  return next;
};
export const worldSfx = () => store.get('ems-world-sfx') !== '0';
export const setWorldSfx = (on) => store.set('ems-world-sfx', on ? null : '0');
/* микс музыки обучения (пункт владельца 30.11, п. 13: «странно, что не сохраняется выбранный плейлист»): какой микс выбрали в
   проигрывателе обучения — «Волна», настроение, «Пластинки», «Классика»; после перезагрузки играет он же. Нет или недоступен — «Волна» */
export const learnMix = () => { const v = store.get('ems-learn-mix'); return typeof v === 'string' && /^[a-z]{2,20}$/.test(v) ? v : 'wave'; };
export const setLearnMix = (id) => store.set('ems-learn-mix', id && id !== 'wave' && id !== 'auto' ? id : null);
export const worldVolume = () => { const v = parseFloat(store.get('ems-world-volume')); return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.6; };
export const setWorldVolume = (v) => store.set('ems-world-volume', String(v));
