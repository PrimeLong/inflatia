import { describe, expect, it } from 'vitest';
import { checkOfficeReport, officeFile } from '../office-files.js';

const day = '2026-12-06';

describe('финансовые отчёты ревизора', () => {
  it('даёт валидный отчёт и расхождения при смене даты и ведомства', () => {
    const series = new Set();
    for (let i = 1; i <= 28; i += 1) {
      const date = `2026-12-${String(i).padStart(2, '0')}`;
      const cases = Array.from({ length: 4 }, (_, slot) => officeFile(date, slot));
      expect(new Set(cases.map((file) => file.department.title)).size).toBe(4);
      expect(cases.filter((file) => !file.findings.length)).toHaveLength(1);
      cases.forEach((file) => {
        expect(series.has(file.serial)).toBe(false);
        series.add(file.serial);
        const net = file.rows.reduce((balance, row) =>
          balance + row.quantity * row.rate * (row.type === 'out' ? -1 : 1), file.opening);
        expect(file.closing).toBe(net);
        const flagged = file.findings.map(({ id }) => id);
        expect(flagged.includes('seal')).toBe(file.seal.series !== file.printedSeal.series || file.seal.format !== file.printedSeal.format);
        expect(file.rows.filter((row) => flagged.includes(row.id)).every((row) => row.printed !== row.amount)).toBe(true);
      });
    }
  });

  it('требует верные расходы, остаток, расхождения и решение', () => {
    const file = officeFile(day, 1);
    const flags = new Set(['line-2', 'closing', 'seal']);
    const verified = { flags, expenses: '1 222', closing: '935,00', decision: 'return' };
    expect(checkOfficeReport(file, verified).ok).toBe(true);
    expect(checkOfficeReport(file, { ...verified, closing: '0x3a7' }).amounts.closing).toBe(false);
    expect(checkOfficeReport(file, { ...verified, decision: 'approve' }).ok).toBe(false);
    expect(checkOfficeReport(file, { ...verified, flags: new Set(['line-2', 'line-3', 'closing']) })).toMatchObject({
      ok: false, missed: 1, extra: 1,
    });
  });
});
