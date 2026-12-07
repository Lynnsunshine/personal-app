import { describe, expect, it } from 'vitest';
import { getWorkoutCalendarWeeks } from './calendar';

describe('workout month calendar', () => {
  it('returns six Monday-first weeks of consecutive local dates for a leap February', () => {
    const weeks = getWorkoutCalendarWeeks(new Date(2024, 1, 15, 12));
    expect(weeks).toHaveLength(6);
    expect(weeks.map((week) => week.length)).toEqual([7, 7, 7, 7, 7, 7]);
    expect(weeks[0][0]).toEqual(new Date(2024, 0, 29));
    expect(weeks[weeks.length - 1][6]).toEqual(new Date(2024, 2, 10));
    expect(weeks.flat().filter((day) => day.getMonth() === 1)).toHaveLength(29);
    expect(weeks[0][0].getDay()).toBe(1);
    expect(weeks[0][6].getDay()).toBe(0);
  });

  it('keeps dates consecutive across a year boundary', () => {
    const dates = getWorkoutCalendarWeeks(new Date(2026, 0, 1)).flat();
    expect(dates[0]).toEqual(new Date(2025, 11, 29));
    expect(dates.at(-1)).toEqual(new Date(2026, 1, 8));
    for (let index = 1; index < dates.length; index += 1) {
      const previous = new Date(dates[index - 1]);
      previous.setDate(previous.getDate() + 1);
      expect(dates[index]).toEqual(previous);
    }
  });
});
