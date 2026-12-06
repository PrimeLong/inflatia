// Назначение и суммы берутся из сопроводительных документов, а печати — из реестра.
const DEPARTMENTS = [
  {
    title: 'Транспортное управление', account: '04-17', initials: 'ТУ', form: 'КС-02',
    purpose: 'Работа городских маршрутов', wrongPurpose: 'Аренда торговых рядов',
    office: 'Касса пассажирских перевозок', format: 'round', ink: 'blue', series: 'ТУ-041', oldSeries: 'ТУ-014',
    entries: [
      ['in', 'Разовые билеты', 'Продано билетов', 24, 28],
      ['in', 'Проездные на выходные', 'Продано проездных', 8, 85],
      ['in', 'Провоз багажа', 'Квитанции за багаж', 6, 16],
      ['out', 'Топливо для автобусов', 'Топливные талоны', 5, 82],
      ['out', 'Обслуживание машин', 'Заказы мастерской', 3, 145],
      ['out', 'Дежурство диспетчеров', 'Оплаченные смены', 4, 64],
    ],
  },
  {
    title: 'Почтовое управление', account: '12-08', initials: 'ПУ', form: 'КС-05',
    purpose: 'Приём и доставка отправлений', wrongPurpose: 'Печать архивных копий',
    office: 'Касса приёма отправлений', format: 'oval', ink: 'wine', series: 'ПУ-206', oldSeries: 'ПУ-026',
    entries: [
      ['in', 'Обычные посылки', 'Принято посылок', 22, 34],
      ['in', 'Срочная доставка', 'Принято срочных отправлений', 9, 78],
      ['in', 'Упаковка отправлений', 'Коробки по чекам', 17, 12],
      ['out', 'Доставка в соседний район', 'Рейсы по путевым листам', 3, 105],
      ['out', 'Закупка упаковки', 'Пачки упаковки', 7, 46],
      ['out', 'Возвраты отправителям', 'Возвраты по квитанциям', 4, 35],
    ],
  },
  {
    title: 'Городской архив', account: '09-23', initials: 'ГА', form: 'КС-08',
    purpose: 'Выдача копий и справок', wrongPurpose: 'Продажа проездных',
    office: 'Касса читального зала', format: 'square', ink: 'green', series: 'ГА-083', oldSeries: 'ГА-038',
    entries: [
      ['in', 'Заверенные копии', 'Выдано заверенных копий', 19, 34],
      ['in', 'Архивные справки', 'Выдано справок', 12, 54],
      ['in', 'Оцифровка альбомов', 'Обработано альбомов', 5, 86],
      ['out', 'Бумага для копий', 'Куплено пачек', 4, 60],
      ['out', 'Хранение документов', 'Куплено архивных коробов', 6, 47],
      ['out', 'Обслуживание сканеров', 'Заявки по накладным', 3, 98],
    ],
  },
  {
    title: 'Управление ярмарок', account: '16-03', initials: 'УЯ', form: 'КС-10',
    purpose: 'Содержание торговой площади', wrongPurpose: 'Обслуживание маршрутов',
    office: 'Касса городской площади', format: 'diamond', ink: 'purple', series: 'УЯ-117', oldSeries: 'УЯ-071',
    entries: [
      ['in', 'Аренда торговых мест', 'Оплачено мест', 16, 56],
      ['in', 'Ночные подключения к сети', 'Оплачено подключений', 11, 43],
      ['in', 'Хранение тары', 'Оплачено ячеек', 12, 21],
      ['out', 'Уборка торговых рядов', 'Смены по актам', 4, 108],
      ['out', 'Замена светильников', 'Светильники по накладной', 6, 51],
      ['out', 'Доставка ограждений', 'Рейсы по накладной', 3, 92],
    ],
  },
];

const ROUTES = [
  ['purpose', 'closing'],
  ['line-4', 'seal'],
  [],
  ['line-2', 'closing', 'seal'],
];

export function officeFile(day, slot) {
  const dayNumber = Math.floor(Date.parse(day) / 86400000);
  const order = (dayNumber + slot) % DEPARTMENTS.length;
  const department = DEPARTMENTS[order];
  const number = (dayNumber * 4 + slot).toString().padStart(6, '0');
  const serial = `${department.initials}/${number}`;
  const issues = ROUTES[(slot + Math.floor(dayNumber / 4)) % ROUTES.length];
  const seal = { label: department.title, initials: department.initials, series: department.series, format: department.format, ink: department.ink };
  const opening = 185 + (dayNumber + slot * 29) % 310;
  const rows = department.entries.map(([type, label, evidence, baseQuantity, rate], i) => {
    const id = `line-${i + 1}`;
    const quantity = baseQuantity + (dayNumber + slot * 3 + i * 2) % 5;
    const amount = quantity * rate;
    const printed = amount + (issues.includes(id) ? rate * (i % 2 ? 2 : 1) : 0);
    return { id, type, label, evidence, reference: `${type === 'in' ? 'ПКО' : 'РКО'}-${i + 11}`, quantity, rate, amount, printed };
  });
  const income = rows.filter(({ type }) => type === 'in').reduce((sum, row) => sum + row.amount, 0);
  const expenses = rows.filter(({ type }) => type === 'out').reduce((sum, row) => sum + row.amount, 0);
  const closing = opening + income - expenses;
  const printedClosing = closing + (issues.includes('closing') ? rows[0].rate : 0);
  const printedPurpose = issues.includes('purpose') ? department.wrongPurpose : department.purpose;
  const printedSeal = issues.includes('seal')
    ? (dayNumber % 2 ? { ...seal, series: department.oldSeries } : { ...seal, format: DEPARTMENTS[(order + 1) % DEPARTMENTS.length].format })
    : seal;
  const findings = [];
  if (printedPurpose !== department.purpose) findings.push({
    id: 'purpose', explanation: `Счёт ${department.account} открыт для раздела «${department.purpose}», а в отчёте указано «${printedPurpose}».`,
  });
  rows.filter((row) => row.printed !== row.amount).forEach(({ id, reference, label, quantity, rate, amount, printed }) => findings.push({
    id, explanation: `${reference}, «${label}»: ${quantity} × ${rate} = ${amount} кр. В бланке стоит ${printed} кр.`,
  }));
  if (printedClosing !== closing) findings.push({ id: 'closing', explanation: `В бланке остаток ${printedClosing} кр., по выписке — ${closing} кр.` });
  if (printedSeal.series !== seal.series || printedSeal.format !== seal.format) findings.push({
    id: 'seal', explanation: printedSeal.series !== seal.series
      ? `Печать серии ${printedSeal.series} выведена из обращения. Действующая серия — ${seal.series}.`
      : `У печати серии ${seal.series} другая форма. Сверьте оттиск с действующим образцом.`,
  });
  return { serial, day, department, opening, income, expenses, closing, printedPurpose, printedClosing, rows, seal, printedSeal, findings };
}

function toCrowns(input) {
  const value = input.trim().replace(/[\s\u00a0\u202f]/g, '').replace('−', '-').replace(',', '.');
  return /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN;
}

export function checkOfficeReport(file, { flags, expenses, closing, decision }) {
  const actual = new Set(file.findings.map(({ id }) => id));
  const missed = [...actual].filter((id) => !flags.has(id)).length;
  const extra = [...flags].filter((id) => !actual.has(id)).length;
  const amounts = { expenses: toCrowns(expenses) === file.expenses, closing: toCrowns(closing) === file.closing };
  const correctDecision = decision === (actual.size ? 'return' : 'approve');
  return { ok: !missed && !extra && amounts.expenses && amounts.closing && correctDecision, missed, extra, amounts, correctDecision };
}
