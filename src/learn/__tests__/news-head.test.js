import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { NEWS, LATEST_NEWS } from '../news.js';
import { LATEST_NEWS_HEAD } from '../news-head.js';

/* Точка «новое» на нижней панели читает только заголовок свежего выпуска (news-head.js): тексты выпусков не едут в
   стартовом файле. Заголовок обязан совпадать с первым выпуском ленты. */
describe('заголовок свежего выпуска новостей', () => {
  it('знакомит с маршрутами и разделами', () => {
    const issue = NEWS.find(n => n.id === '2026-12-20-sections');
    expect(issue.items.map(item => item.title)).toEqual(['Маршрут', 'Учебник', 'Личные рекорды']);
  });
  it('объявляет обновление юнита и главы о картелях', () => {
    const issue = NEWS.find((n) => n.id === '2026-12-20-cartel');
    expect(issue.items.map((item) => item.title)).toEqual(['Два перевозчика', 'Поиск в учебнике', 'Подсказка к расчётам', 'Олигополия и картели']);
  });
  it('объявляет уровни и объясняет выбор темы', () => {
    const issue = NEWS.find((n) => n.id === '2026-12-20-motion');
    expect(NEWS.find(n => n.id === '2026-12-20-levels').items.map(item => item.title)).toEqual(['Выбор уровня', 'Следующий урок', 'Внутри урока']);
    expect(issue.items[1].text).toContain('профиля');
  });
  it('совпадает с первым выпуском ленты', () => {
    expect(LATEST_NEWS_HEAD).toEqual({ id: NEWS[0].id, date: NEWS[0].date, color: NEWS[0].color, title: NEWS[0].title });
    expect(LATEST_NEWS.id).toBe(LATEST_NEWS_HEAD.id);
  });
  it('новый юнит объявлен в ленте: «Сберкасса» — первым пунктом своего выпуска (16.11), с уровнем и местом на Пути', () => {
    const issue = NEWS.find((n) => n.id === '2026-11-16');
    const item = issue.items[0];
    expect(item.title).toContain('«Сберкасса»');
    expect(item.text).toContain('Начальном уровне');
    expect(item.text).toContain('«Биржи труда»');
    expect(issue.title).toContain('Сберкасса');
  });
  it('выпуск 06.12 объявляет ярмарку, лабораторию и работу в лавке', () => {
    const issue = NEWS.find((n) => n.id === '2026-12-06');
    expect(issue.items.map((item) => item.title)).toEqual(['Обновлённые уроки и «Олигополия»', 'Календарь ярмарки', 'Лаборатория функций', 'Работа в лавке']);
  });
  it('выпуск 30.11: «Отчёт», карта Пути, Инфля помнит разговор, музыка, голос, учебник', () => {
    const t = NEWS.find((n) => n.id === '2026-11-30').items.map((i) => i.title).join(' | ');
    ['Задание «Отчёт»', 'Новая карта Пути', 'Инфля помнит разговор', 'Музыка', 'Голосом — в поле', 'Учебник и уроки', 'Мелочи'].forEach((w) => expect(t).toContain(w));
  });
  it('выпуск 29.11, вечер: классика, Инфля в каждом уроке, действия под ответом, голос, учебник', () => {
    const issue = NEWS.find((n) => n.id === '2026-11-29-evening');
    const t = issue.items.map((i) => i.title).join(' | ');
    ['Микс «Классика»', 'Инфля — в каждом уроке', 'Новое под ответом Инфли', 'Голос — сколько нужно', 'Учебник: решает Инфля', 'Мелочи'].forEach((w) => expect(t).toContain(w));
    expect(issue.items[0].text).toContain('общественное достояние');
  });
  it('выпуск 29.11: помощник, разговор с автором книги, проверка письменных, ЕГЭ и ОГЭ, «Чтение» на алмаз', () => {
    const n = NEWS.find((x) => x.id === '2026-11-29');
    const t = n.items.map((i) => i.title).join(' | ');
    ['Спросить Инфлю', 'Разговор с автором книги', 'проверяет письменные', 'ЕГЭ и ОГЭ', '«Чтение» на алмаз', 'Мелочи'].forEach((w) => expect(t).toContain(w));
    expect(n.items[0].text).toContain('15 бесплатных вопросов');
    expect(n.items[1].text).toContain('в конце');
  });
  it('выпуск 28.11: юнит «Своё дело» первым пунктом, один калькулятор, примерка темы, дерево, монеты', () => {
    const n28 = NEWS.find((n) => n.id === '2026-11-28');
    const t28 = n28.items.map((i) => i.title).join(' | ');
    ['Юнит «Своё дело»', 'Один калькулятор', 'Примерка темы', 'Денежное дерево', 'Дождь монет', 'Мелочи'].forEach((w) => expect(t28).toContain(w));
    expect(n28.items[0].text).toContain('Начальном уровне');
    expect(n28.items[0].text).toContain('«Базара»');
  });
  it('выпуск 25.11: задание «Данные» первым пунктом, во всех юнитах, задание 9 ЕГЭ, музыка, «Повторить ошибки»', () => {
    const n25 = NEWS.find((n) => n.id === '2026-11-25');
    const t25 = n25.items.map((i) => i.title).join(' | ');
    ['Задание «Данные»', 'Во всех юнитах', 'Задание 9 ЕГЭ и 12 ОГЭ', 'Практика — разная', 'Музыка', '«Повторить ошибки»'].forEach((w) => expect(t25).toContain(w));
    expect(n25.items[0].text).toContain('круговая диаграмма');
  });
  it('выпуск 22.11: юнит «Базар» первым пунктом, особые уроки, алмазные тесты, минуты, лавка', () => {
    const n22 = NEWS.find((n) => n.id === '2026-11-22');
    const t22 = n22.items.map((i) => i.title).join(' | ');
    ['Юнит «Базар»', 'Особые уроки', 'Алмазные тесты', 'Минуты урока', 'Лавка'].forEach((w) => expect(t22).toContain(w));
    expect(n22.items[0].text).toContain('Начальном уровне');
    expect(n22.items[0].text).toContain('«Сберкассы»');
  });
  it('выпуск 21.11: политика, журнал уборки, дизлайк, Инфля откликается, особые уроки', () => {
    const t21 = NEWS.find((n) => n.id === '2026-11-21').items.map((i) => i.title).join(' | ');
    ['Политика', 'Журнал уборки', 'Дизлайк', 'Инфля откликается', 'Особые уроки'].forEach((w) => expect(t21).toContain(w));
  });
  it('выпуск 20.11: шахта 2.0, одна шахта на устройствах, пластинки, музыка и книги, живая модель', () => {
    const t20 = NEWS.find((n) => n.id === '2026-11-20').items.map((i) => i.title).join(' | ');
    ['Шахта 2.0', 'Одна шахта', 'Пластинки', 'Музыка и книги', 'Живая модель'].forEach((w) => expect(t20).toContain(w));
  });
  it('выпуск 19.11: шахта, графики мини-игр, «Нарисуй сам», один дизайн уроков', () => {
    const t19 = NEWS.find((n) => n.id === '2026-11-19').items.map((i) => i.title).join(' | ');
    ['Шахта', 'Мини-игры', '«Нарисуй сам»', 'Один дизайн', 'Оглавление', 'Пластинки', 'Полироль'].forEach((w) => expect(t19).toContain(w));
  });
  it('выпуск 18.11, вечер: пластинки, учебник, график на весь экран, «Мир»', () => {
    const t = NEWS.find((n) => n.id === '2026-11-18-evening').items.map((i) => i.title).join(' | ');
    ['Пластинки', 'Учебник', 'График на весь экран', '«Нарисуй сам»', 'Музыка', '«Мир»'].forEach((w) => expect(t).toContain(w));
  });
  it('выпуск 18.11: проигрыватель, живой график, кисть и ластик; пункты не повторяются', () => {
    const issue = NEWS.find((n) => n.id === '2026-11-18');
    const t18 = issue.items.map((i) => i.title).join(' | ');
    ['Новый проигрыватель', 'График на весь экран', '«Нарисуй сам»', 'Тема урока', 'Задания и забег'].forEach((w) => expect(t18).toContain(w));
  });
  it('выпуск 16.11, вечер: терминал инвестора, альбом персоналий, график на весь экран; пункты выпуска не повторяются', () => {
    const issue = NEWS.find((n) => n.id === '2026-11-16-evening');
    const titles = issue.items.map((i) => i.title).join(' | ');
    ['Терминал частного инвестора', 'альбом марок', 'График на весь экран', 'Музыка', 'закрасьте область'].forEach((w) => expect(titles).toContain(w));
    NEWS.forEach((n) => expect(new Set(n.items.map((i) => i.title)).size).toBe(n.items.length));
  });
  it('оболочка не тянет тексты выпусков: импортирует news-head.js, а не news.js', () => {
    const shell = readFileSync(new URL('../../MacroSimulator.jsx', import.meta.url), 'utf8');
    expect(shell).toContain("from './learn/news-head.js'");
    expect(shell).not.toMatch(/from '\.\/learn\/news\.js'/);
  });
});
