/* КЛАССИКА (пункт владельца 29.11, вечер: «добавь классической музыки — общественное достояние, без копирайта, крутые
   классические вещи»). Записи с Wikimedia Commons, у которых и музыка, и само исполнение — общественное достояние
   (лицензия «Public domain» или CC0; большая часть — Musopen: оркестр и пианисты записали классику и отдали записи в
   общественное достояние). Файлы — public/music/<track>.mp3 (перекодированы в 128 кбит/с, громкость выровнена под остальные
   пьесы); откуда каждая запись, кто играет и под какой лицензией — music/CLASSICS.md.

   В проигрывателе обучения — свой микс «Классика», бесплатно, для всех. В миксе — только записи с ready: true (файл уже
   лежит в public/music — проверяет тест src/audio/__tests__/classics.test.js); нет ни одной — микса в проигрывателе нет. Синтез у пьесы — запасной (файл не загрузился):
   спокойная пьеса того же склада (base), чтобы не было тишины. Модуль лёгкий: только данные. */
export const CLASSICS = [
  { track: 'cl-beethoven5', ready: true, composer: 'Людвиг ван Бетховен', name: 'Симфония № 5 — I. Allegro con brio', year: 1808, base: 'anthem' },
  { track: 'cl-moonlight', ready: true, composer: 'Людвиг ван Бетховен', name: '«Лунная соната» — I. Adagio sostenuto', year: 1801, base: 'ledger' },
  { track: 'cl-mozart40', ready: true, composer: 'Вольфганг Амадей Моцарт', name: 'Симфония № 40 — I. Molto allegro', year: 1788, base: 'cabinet' },
  { track: 'cl-nachtmusik', ready: false, composer: 'Вольфганг Амадей Моцарт', name: '«Маленькая ночная серенада» — I. Allegro', year: 1787, base: 'promenade' },
  { track: 'cl-chopin-nocturne', ready: true, composer: 'Фредерик Шопен', name: 'Ноктюрн ми-бемоль мажор, op. 9 № 2', year: 1832, base: 'ledger' },
  { track: 'cl-chopin-raindrop', ready: true, composer: 'Фредерик Шопен', name: 'Прелюдия «Капли дождя»', year: 1839, base: 'ledger' },
  { track: 'cl-grieg-morning', ready: true, composer: 'Эдвард Григ', name: '«Утро» из «Пер Гюнта»', year: 1875, base: 'dawn' },
  { track: 'cl-grieg-king', ready: true, composer: 'Эдвард Григ', name: '«В пещере горного короля»', year: 1875, base: 'anthem' },
  { track: 'cl-tchaikovsky-swan', ready: false, composer: 'Пётр Ильич Чайковский', name: '«Лебединое озеро» — сцена', year: 1876, base: 'northlight' },
  { track: 'cl-dvorak-new-world', ready: true, composer: 'Антонин Дворжак', name: 'Симфония «Из Нового Света» — финал', year: 1893, base: 'anthem' },
  { track: 'cl-satie-gymnopedie', ready: true, composer: 'Эрик Сати', name: 'Гимнопедия № 1', year: 1888, base: 'northlight' },
  { track: 'cl-beethoven7', ready: false, composer: 'Людвиг ван Бетховен', name: 'Симфония № 7 — II. Allegretto', year: 1812, base: 'cabinet' },
  { track: 'cl-vivaldi-spring', ready: false, composer: 'Антонио Вивальди', name: '«Времена года», «Весна» — I. Allegro', year: 1725, base: 'promenade' },
  { track: 'cl-brahms-hungarian', ready: false, composer: 'Иоганнес Брамс', name: 'Венгерский танец № 5', year: 1869, base: 'anthem' },
  { track: 'cl-debussy-clair', ready: false, composer: 'Клод Дебюсси', name: '«Лунный свет»', year: 1905, base: 'northlight' },
];
export const CLASSICS_READY = CLASSICS.filter((c) => c.ready);
export const CLASSIC_TRACKS = CLASSICS_READY.map((c) => c.track);
// фамилия композитора — короткая подпись в проигрывателе: «Бетховен · Симфония № 5 — I. Allegro con brio»
export const composerShort = (c) => c.composer.split(/\s+/).slice(-1)[0];
