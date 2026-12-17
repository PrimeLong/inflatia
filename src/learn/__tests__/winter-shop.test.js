import { describe, it, expect } from 'vitest';
import { emptyLearn, normalizeLearn } from '../../textbook/learn-state.js';
import { WINTER_ITEMS, OUTFIT_BY_ID, shopDay, buy, earn, setWear, deskOf, themeOf, outfitOf } from '../rewards.js';

const at = Date.parse('2026-12-01T00:00:00Z');
const end = Date.parse('2027-01-01T00:00:00Z');
const rich = earn(emptyLearn(), 15000, null, at - 1);
describe('Зимняя ярмарка в лавке', () => {
  it('покупки доступны весь декабрь по Гринвичу, отдельно от ежедневной скидки и Хеллоуина', () => {
    expect(WINTER_ITEMS.map((id) => OUTFIT_BY_ID[id].slot)).toEqual(['head', 'hand', 'desk', 'theme', 'theme']);
    for (const day of ['2026-12-01', '2026-12-31']) {
      const shop = shopDay(rich, day);
      expect(shop.winter).toEqual(WINTER_ITEMS);
      expect([...shop.season, ...shop.showcase, ...shop.rare].some((id) => WINTER_ITEMS.includes(id))).toBe(false);
    }
    for (const id of WINTER_ITEMS) {
      for (const now of [at - 1, end, Date.parse('2026-10-31')]) expect(buy(rich, id, now).ok).toBe(false);
      for (const now of [at, end - 1]) expect(buy(rich, id, now).ok).toBe(true);
    }
  });
  it('после ярмарки купленное можно снять и вернуть, некупленные темы скрыты', () => {
    let s = rich;
    for (const id of ['snowcap', 'snowglobe', 'theme-market', 'desk-baubles']) {
      s = normalizeLearn(buy(s, id, at).s);
      expect(buy(s, id, at).ok).toBe(false);
      const slot = OUTFIT_BY_ID[id].slot;
      s = setWear(setWear(s, slot, null, end), slot, id, end + 1);
    }
    const shop = shopDay(s, '2027-01-01');
    expect(shop.winter).toEqual([]);
    expect(shop.theme).not.toContain('theme-frost');
    expect(shop.theme).toContain('theme-market');
    expect(shop.desk).toContain('desk-baubles');
    expect(themeOf(s)).toBe('theme-market');
    expect(deskOf(s)).toBe('desk-baubles');
    expect(outfitOf(s)).toMatchObject({ head: 'snowcap', hand: 'snowglobe' });
  });
});
