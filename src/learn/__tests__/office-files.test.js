import { describe, expect, it } from 'vitest';
import { officeFile } from '../office-files.js';
import { investigation, judgeInvestigation } from '../office-investigation.js';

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
        const story = investigation(file);
        const attachments = flagged.length
          ? flagged.map((id) => ({ purpose: 'permit', seal: 'registry', closing: 'tape' }[id] || id.replace('line-', 'voucher-')))
          : ['registry', 'tape'];
        const order = flagged.includes('seal') ? 'hold' : flagged.length ? 'return' : 'approve';
        expect(story.order).toBe(order);
        expect(judgeInvestigation(file, { order, pins: attachments, closing: String(net) }).ok).toBe(true);
        expect(file.rows.filter((row) => flagged.includes(row.id)).every((row) => row.printed !== row.amount)).toBe(true);
      });
    }
  });

  it('отзывает распоряжение с неверным штампом, приложением или расчётом', () => {
    const file = officeFile(day, 1);
    const verified = { pins: ['voucher-2', 'tape', 'registry'], closing: '935.00', order: 'hold' };
    expect(judgeInvestigation(file, verified).ok).toBe(true);
    expect(judgeInvestigation(file, { ...verified, closing: '0x3a7' })).toMatchObject({ ok: false, message: expect.stringContaining('кассовым журналом') });
    expect(judgeInvestigation(file, { ...verified, order: 'approve' })).toMatchObject({ ok: false, message: expect.stringContaining('Платёж ушёл') });
    expect(judgeInvestigation(file, { ...verified, pins: ['voucher-2', 'voucher-3', 'tape'] })).toMatchObject({
      ok: false, message: expect.stringContaining('Приложенные документы'),
    });
  });
});
