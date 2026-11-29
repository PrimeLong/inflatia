/* выгрузка аналитики (пункт владельца 29.11, п. 12): CSV по разделам для Excel — «;», BOM, дробные с запятой, кавычки
   там, где они нужны; JSON — отчёт как есть; ни логинов, ни имён в выгрузке нет (их нет и в отчёте). */
import { describe, it, expect } from 'vitest';
import { reportCsv, reportJson, exportName } from '../analytics-export.js';

const DATA = {
  days: 30,
  totals: { lessons: { now: 12, prev: 8, today: 2 }, starts: { now: 20, prev: 10, today: 3 }, accuracy: { now: 0.8125, prev: 0.7 } },
  daily: [{ day: '2026-11-28', lesson_done: 3, garden_open: 1 }, { day: '2026-11-29', lesson_done: 2, garden_open: 0 }],
  funnel: [{ event: 'welcome_start', label: 'Открыли приветствие', count: 40 }, { event: 'first_lesson_done', label: 'Прошли первый урок', count: 25 }],
  features: [{ event: 'garden_open', label: 'Сад Инфли', now: 1, prev: 0, today: 0, month: 1 }],
  lessons: [{ id: 'sc-l1', start: 10, done: 7, finish: 0.7, minutes: 4.25, quit: 3, quitStep: 5, quitAtStep: 2 }],
  exercises: [{ id: 'sc-e1-best', total: 6, correct: 1, share: 1 / 6 }],
  hardest: [],
  reports: { fresh: 2, byReason: { wrong: 2 } },
};

describe('выгрузка аналитики в CSV', () => {
  const csv = reportCsv(DATA, { lessonTitle: (id) => (id === 'sc-l1' ? 'Выбор; цена' : id), exerciseText: () => 'Что «дороже»: "время" или деньги?', reasonLabel: (r) => (r === 'wrong' ? 'Неверный ответ' : r), now: Date.UTC(2026, 10, 29) });
  const lines = csv.slice(1).split('\r\n');
  it('BOM, «;», разделы со своими шапками', () => {
    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    expect(lines[0]).toBe('Инфляция — аналитика;2026-11-29;за 30 дней');
    ['# Сводка: 7 дней против прошлых 7', '# По дням', '# Воронка', '# Разделы', '# Уроки', '# Упражнения', '# Новые сообщения об ошибках']
      .forEach((h) => expect(lines, h).toContain(h));
  });
  it('числа: дробные — с запятой, доли — в процентах; подписи событий — из отчёта', () => {
    expect(lines).toContain('Точность с первой попытки, %;81,3;70;');
    expect(lines).toContain('Пройдено уроков;12;8;2');
    expect(lines).toContain('День;lesson_done;Сад Инфли (garden_open)');
    expect(lines).toContain('2026-11-28;3;1');
    expect(lines).toContain('Прошли первый урок;first_lesson_done;25;62,5');
    expect(lines).toContain('"Выбор; цена";sc-l1;10;7;70;4,25;3;5;2');
    expect(lines).toContain('Неверный ответ;2');
  });
  it('кавычки и «;» в тексте — в кавычках, кавычки удвоены', () => {
    expect(lines).toContain('sc-e1-best;"Что «дороже»: ""время"" или деньги?";6;1;16,7');
  });
  it('без полного отчёта — «самые трудные»; JSON и имя файла', () => {
    const short = reportCsv({ ...DATA, exercises: undefined, hardest: [{ id: 'x', total: 5, correct: 1, share: 0.2 }] });
    expect(short).toContain('# Самые трудные упражнения');
    expect(JSON.parse(reportJson(DATA, Date.UTC(2026, 10, 29)))).toMatchObject({ app: 'inflatia', exported: '2026-11-29T00:00:00.000Z', days: 30 });
    expect(exportName('csv', Date.UTC(2026, 10, 29))).toBe('inflatia-analytics-2026-11-29.csv');
  });
});
