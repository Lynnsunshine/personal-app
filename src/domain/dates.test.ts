import { describe, expect, it } from 'vitest';

const dateModules = import.meta.glob<{
  formatLocalDate: (date: Date) => string;
  getLocalWeekRange: (date: Date) => { start: string; end: string };
}>('./dates.ts');

async function loadDateHelpers() {
  const load = dateModules['./dates.ts'];
  expect(load, 'Local date helpers have not been implemented yet').toBeDefined();
  if (!load) return null;
  return load();
}

describe('local date helpers', () => {
  it('formats a local date at midnight without moving it to another day', async () => {
    const helpers = await loadDateHelpers();
    expect(helpers?.formatLocalDate(new Date(2026, 11, 7, 0, 30))).toBe('2026-12-07');
  });

  it('returns Monday through Sunday for a Sunday date across a year boundary', async () => {
    const helpers = await loadDateHelpers();
    expect(helpers?.getLocalWeekRange(new Date(2026, 0, 4))).toEqual({
      start: '2025-12-29',
      end: '2026-01-04',
    });
  });

  it('formats leap day as the final day of February', async () => {
    const helpers = await loadDateHelpers();
    expect(helpers?.formatLocalDate(new Date(2024, 1, 29, 12))).toBe('2024-02-29');
  });
});
