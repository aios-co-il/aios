import { describe, expect, test } from "vitest";

import {
  resolveBoardDateRange,
  shiftBoardDate,
  weekDaysFrom,
} from "./boardDates";

const day = new Date(2026, 11, 11);

describe("boardDates", () => {
  test("covers one day, seven days or the month", () => {
    expect(resolveBoardDateRange("daily", day)).toEqual({
      start: day,
      end: day,
    });
    expect(resolveBoardDateRange("weekly", day)).toEqual({
      start: day,
      end: new Date(2026, 11, 17),
    });
    expect(resolveBoardDateRange("monthly", day)).toEqual({
      start: new Date(2026, 11, 1),
      end: new Date(2026, 11, 31),
    });
    expect(weekDaysFrom(day)).toHaveLength(7);
  });

  test("moves by a day, a week or a month", () => {
    expect(shiftBoardDate("daily", day, -1)).toEqual(new Date(2026, 11, 10));
    expect(shiftBoardDate("weekly", day, 1)).toEqual(new Date(2026, 11, 18));
    expect(shiftBoardDate("monthly", day, 1)).toEqual(new Date(2027, 0, 11));
  });
});
