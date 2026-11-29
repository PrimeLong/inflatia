/* ВЫГРУЗКА АНАЛИТИКИ (пункт владельца 29.11, п. 12: «нужна возможность выгрузки аналитики»). Экран — src/learn-analytics.jsx.
   Тот же отчёт, что на экране (api/events.js, report — с full: все уроки и упражнения), только счётчики — без логинов,
   имён и адресов. CSV — одним файлом по разделам, через «;» и с BOM: Excel на русском открывает его сразу, дробные —
   с запятой. JSON — отчёт как есть, для своих расчётов. Модуль чистый: его читают тесты. */

const SEP = ';';
const cell = (v) => {
  if (v == null) return '';
  const t = typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000).replace('.', ',')) : String(v);
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const row = (cells) => cells.map(cell).join(SEP);
const pct = (x) => (x == null ? null : Math.round(x * 1000) / 10);

/* opts.lessonTitle(id), opts.exerciseText(id) — названия для людей; opts.eventLabel(ev) — подписи столбцов «По дням» */
export function reportCsv(data, { lessonTitle = () => '', exerciseText = () => '', eventLabel = null, reasonLabel = (r) => r, now = Date.now() } = {}) {
  const out = [];
  // подписи событий — из самого отчёта (воронка и разделы), остальные — кодом события
  const known = Object.fromEntries([...(data.funnel || []), ...(data.features || [])].filter((x) => x.label).map((x) => [x.event, x.label]));
  const label = eventLabel || ((e) => (known[e] ? `${known[e]} (${e})` : e));
  const section = (title, head, rows) => { out.push(row([`# ${title}`]), row(head), ...rows.map(row), ''); };
  out.push(row(['Инфляция — аналитика', new Date(now).toISOString().slice(0, 10), `за ${data.days || 30} дней`]), row(['Только счётчики: без логинов, имён и адресов']), '');
  const t = data.totals || {};
  const TOT = [['Пройдено уроков', t.lessons], ['Начато уроков', t.starts], ['Новых аккаунтов', t.accounts], ['Новых посетителей', t.newcomers],
    ['Остановлено выплат монет', t.coinsGuard], ['Списано монет (дюп)', t.coinsClawback]];
  section('Сводка: 7 дней против прошлых 7', ['Показатель', '7 дней', 'Прошлые 7 дней', 'Сегодня'], [
    ...TOT.filter(([, v]) => v).map(([label, v]) => [label, v.now, v.prev, v.today]),
    ...(t.accuracy ? [['Точность с первой попытки, %', pct(t.accuracy.now), pct(t.accuracy.prev), null]] : []),
  ]);
  const daily = data.daily || [];
  if (daily.length) {
    const evs = Object.keys(daily[0]).filter((k) => k !== 'day');
    section('По дням', ['День', ...evs.map(label)], daily.map((d) => [d.day, ...evs.map((e) => d[e] || 0)]));
  }
  section('Воронка', ['Шаг', 'Событие', 'Устройств за 30 дней', 'От первого шага, %'],
    (data.funnel || []).map((f, i, all) => [f.label, f.event, f.count, all[0] && all[0].count ? pct(f.count / all[0].count) : null]));
  if (data.features) section('Разделы', ['Раздел', 'Событие', '7 дней', 'Прошлые 7 дней', 'Сегодня', '30 дней'], data.features.map((f) => [f.label, f.event, f.now, f.prev, f.today, f.month]));
  if (data.lessons) {
    section('Уроки', ['Урок', 'Код', 'Начали', 'Дошли до конца', 'Дошли, %', 'Минут в среднем', 'Вышли', 'Чаще выходят на шаге', 'Выходов на этом шаге'],
      data.lessons.map((l) => [lessonTitle(l.id), l.id, l.start, l.done, pct(l.finish), l.minutes, l.quit, l.quitStep, l.quitAtStep]));
  }
  const exs = data.exercises || data.hardest || [];
  section(data.exercises ? 'Упражнения' : 'Самые трудные упражнения', ['Код', 'Начало условия', 'Ответов', 'Верно с первой попытки', 'Верно, %'],
    exs.map((x) => [x.id, exerciseText(x.id), x.total, x.correct, pct(x.share)]));
  if (data.reports) {
    section('Новые сообщения об ошибках', ['Причина', 'Сообщений'], Object.entries(data.reports.byReason || {}).sort((a, b) => b[1] - a[1]).map(([r, n]) => [reasonLabel(r), n]));
  }
  return `﻿${out.join('\r\n')}`;
}
export const reportJson = (data, now = Date.now()) => JSON.stringify({ app: 'inflatia', exported: new Date(now).toISOString(), ...data }, null, 2);
export const exportName = (ext, now = Date.now()) => `inflatia-analytics-${new Date(now).toISOString().slice(0, 10)}.${ext}`;

// сохранить файл на устройство (браузер): ссылка с download
export function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
