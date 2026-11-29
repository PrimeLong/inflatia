/* КЛАССИКА (пункт владельца 29.11, вечер: «добавь классической музыки — общественное достояние, без копирайта, крутые
   классические вещи»). Записи с Wikimedia Commons, у которых и музыка, и само исполнение — общественное достояние
   (лицензия «Public domain» или CC0; большая часть — Musopen: оркестр и пианисты записали классику и отдали записи в
   общественное достояние). Файлы — public/music/<track>.mp3 (перекодированы в 128 кбит/с, громкость выровнена под остальные
   пьесы); откуда каждая запись, кто играет и под какой лицензией — music/CLASSICS.md.

   В проигрывателе обучения — свой микс «Классика», бесплатно, для всех. Синтез у пьесы — запасной (файл не загрузился):
   спокойная пьеса того же склада (base), чтобы не было тишины. Модуль лёгкий: только данные. */
export const CLASSICS = [
  { track: 'cl-beethoven5', composer: 'Людвиг ван Бетховен', name: 'Симфония № 5 — I. Allegro con brio', year: 1808, base: 'anthem' },
  { track: 'cl-moonlight', composer: 'Людвиг ван Бетховен', name: '«Лунная соната» — I. Adagio sostenuto', year: 1801, base: 'ledger' },
  { track: 'cl-mozart40', composer: 'Вольфганг Амадей Моцарт', name: 'Симфония № 40 — I. Molto allegro', year: 1788, base: 'cabinet' },
  { track: 'cl-nachtmusik', composer: 'Вольфганг Амадей Моцарт', name: '«Маленькая ночная серенада» — I. Allegro', year: 1787, base: 'promenade' },
];
export const CLASSIC_TRACKS = CLASSICS.map((c) => c.track);
// фамилия композитора — короткая подпись в проигрывателе: «Бетховен · Симфония № 5 — I. Allegro con brio»
export const composerShort = (c) => c.composer.split(/\s+/).slice(-1)[0];
