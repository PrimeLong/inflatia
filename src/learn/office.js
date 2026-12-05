// Receipts for retired upgrades remain in the profile. Each contributes its purchase price once.
const RETIRED = { 'dust-cloth': 24, 'dust-polish': 36, 'dust-log': 48 };
export const officeRefund = (state) => Object.entries(RETIRED).reduce((sum, [id, price]) => sum + (state.owned?.[id] ? price : 0), 0);
export const OFFICE_PAY = 4;
export const OFFICE_LIMIT = 4;
export const officeKey = (day, slot) => `office:${day}:${slot}`;
const OFFICES = [
  ['Почтовое управление', 'посылок', 'доставка', 'ПУ'],
  ['Транспортное бюро', 'билетов', 'поездки', 'ТБ'],
  ['Городской архив', 'копий', 'копирование', 'ГА'],
  ['Управление ярмарок', 'мест', 'аренда', 'УЯ'],
];
export function officeFile(day, slot) {
  const seed = Math.floor(Date.parse(day) / 86400000) * 7 + slot;
  const office = seed % OFFICES.length;
  const [issuer, units, purpose, seal] = OFFICES[office];
  const quantity = 18 + seed % 35;
  const rate = 12 + seed % 11;
  const cost = 90 + seed % 63;
  const total = quantity * rate - cost;
  const faults = (Math.floor(seed / 4) + slot * 3) % 8;
  const other = OFFICES[(office + 1) % OFFICES.length];
  return { issuer, units, purpose, seal, quantity, rate, cost, total, printedTotal: total + (faults & 2 ? rate : 0),
    printedPurpose: faults & 1 ? other[2] : purpose, printedSeal: faults & 4 ? other[3] : seal,
    faults, serial: String(seed).slice(-6) };
}
