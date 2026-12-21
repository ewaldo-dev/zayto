import { classifyWindowResize } from "../../../src/features/exam/hooks/useExamProctoring";

describe("classifyWindowResize", () => {
  it("allows 90-degree tablet rotation from portrait to landscape", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 800 }, false)
    ).toBe("rotation");
  });

  it("allows rotation with minor system bar inset differences", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 760 }, false)
    ).toBe("rotation");
  });

  it("waits when rotation happens while soft keyboard is open", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 800 }, true)
    ).toBe("ignore_keyboard");
  });

  it("immediately blocks landscape side-by-side split-screen", () => {
    expect(
      classifyWindowResize({ width: 1280, height: 800 }, { width: 630, height: 800 }, false)
    ).toBe("split_immediate");
  });

  it("immediately blocks portrait side-by-side split-screen", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 400, height: 1280 }, false)
    ).toBe("split_immediate");
  });

  it("uses grace timer for stacked split-screen when keyboard is closed", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 620 }, false)
    ).toBe("split_grace");
  });

  it("ignores height shrink when soft keyboard is open", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 700 }, true)
    ).toBe("normal");
  });

  it("treats small layout fluctuations within thresholds as normal", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 1240 }, false)
    ).toBe("normal");
  });
});
