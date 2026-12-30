import { formatDayMonthNl, formatShortDateNl } from "../../../src/core/utils/shortDateNl";

test("formats a local date with a short Dutch month", () => {
  expect(formatShortDateNl(new Date(2026, 11, 14, 23, 59))).toBe("14 dec 2026");
  expect(formatShortDateNl(new Date(2027, 2, 1, 0, 0))).toBe("1 mrt 2027");
  expect(formatDayMonthNl(new Date(2026, 4, 5))).toBe("5 mei");
});
