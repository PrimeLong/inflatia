/* Подключён ли помощник «Спросить Инфлю» (GET /api/ask → on): один запрос на запуск приложения. Не подключён, сбой, нет
   сети — входа в разговор нет вовсе: не показываем то, что не работает. Читают урок (src/learn-lesson.jsx), учебник и книги
   (src/learn-report.jsx, полоска выделенного текста) и «Чтение» (src/learn-reading.jsx, разговор с автором). */
let askOnP = null;
export const askOn = () => (askOnP || (askOnP = fetch('/api/ask', { credentials: 'same-origin' })
  .then((r) => (r.ok ? r.json() : {})).then((d) => !!d && d.on === true).catch(() => false)));
// код разговора — заранее, как только известно, что помощник подключён: первое касание открывает его без задержки
export const preloadAsk = () => import('./learn-ask.jsx').catch(() => {});
