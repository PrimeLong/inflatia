/* Подключён ли помощник «Спросить Инфлю». Читают урок (src/learn-lesson.jsx), учебник и книги (src/learn-report.jsx,
   src/learn-shelf.jsx), «Чтение» (src/learn-reading.jsx) и проверка письменных (src/grade-box.jsx).

   Спрашиваем по аккаунту — POST /api/ask { action: 'status' } с ключом входа: закрытый сайт (api/_lib/gate.js) пропускает
   такой запрос и без cookie пропуска (жалоба владельца 29.11: «нажимаю на Инфлю — ничего нет»: GET без пропуска получал 403,
   и помощник считался выключенным до перезагрузки). «Подключён» помним до конца запуска; отказ или сбой — нет: через
   RETRY_MS спросим снова. askState() — ещё и почему выключен: off (сервер без ключа нейросети), noauth (нет аккаунта),
   down (нет связи или сбой). */
import { loadAccount } from './account.jsx';

export const RETRY_MS = 30_000;
let last = null; // { p, at, v }
const ask = (account) => fetch('/api/ask', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
  body: JSON.stringify({ token: account.token, action: 'status' }),
}).then((r) => (r.ok ? r.json().then((d) => ({ on: !!d && d.on === true, why: d && d.on === true ? null : 'off', status: d }))
  : { on: false, why: r.status === 401 ? 'noauth' : 'down' })).catch(() => ({ on: false, why: 'down' }));

export function askState({ fresh = false } = {}) {
  const account = loadAccount();
  if (!account) return Promise.resolve({ on: false, why: 'noauth' });
  if (last && !fresh && (last.v === true || Date.now() - last.at < RETRY_MS)) return last.p;
  const entry = { at: Date.now(), v: null, p: null };
  entry.p = ask(account).then((s) => { entry.v = s.on; return s; });
  last = entry;
  return entry.p;
}
export const askOn = (opts) => askState(opts).then((s) => s.on);
// для тестов: забыть ответ
export const resetAskOn = () => { last = null; };
// код разговора — заранее, как только известно, что помощник подключён: первое касание открывает его без задержки
export const preloadAsk = () => import('./learn-ask.jsx').catch(() => {});
