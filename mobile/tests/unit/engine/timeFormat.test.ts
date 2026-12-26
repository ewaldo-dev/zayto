import { formatClockDuration } from "../../../src/engine/timeFormat";

describe("formatClockDuration", () => {
  test("formats minutes and padded seconds and clamps negative or non-finite values", () => {
    expect(formatClockDuration(263)).toBe("4:23");
    expect(formatClockDuration(65)).toBe("1:05");
    expect(formatClockDuration(0)).toBe("0:00");
    expect(formatClockDuration(-12)).toBe("0:00");
    expect(formatClockDuration(Number.NaN)).toBe("0:00");
    expect(formatClockDuration(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});
