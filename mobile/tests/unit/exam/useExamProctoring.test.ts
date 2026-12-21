import { classifyWindowResize } from "../../../src/features/exam/hooks/useExamProctoring";

describe("classifyWindowResize", () => {
  it("allows 90-degree tablet rotation from portrait to landscape", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("allows rotation with minor system bar inset differences", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 740 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("allows Android adjustResize rotation while soft keyboard is open", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 500 }, true, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("allows exiting split-screen into a rotated fullscreen orientation", () => {
    expect(
      classifyWindowResize({ width: 400, height: 1280 }, { width: 1280, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("immediately blocks landscape side-by-side split-screen", () => {
    expect(
      classifyWindowResize({ width: 1280, height: 800 }, { width: 630, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("split_immediate");
  });

  it("immediately blocks portrait side-by-side split-screen", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 400, height: 1280 }, false, {
        width: 800,
        height: 1280,
      })
    ).toBe("split_immediate");
  });

  it("immediately blocks asymmetric 800x800 split-screen on a landscape tablet", () => {
    expect(
      classifyWindowResize({ width: 1280, height: 800 }, { width: 800, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("split_immediate");
  });

  it("uses grace timer for stacked split-screen when keyboard is closed", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 620 }, false, {
        width: 800,
        height: 1280,
      })
    ).toBe("split_grace");
  });

  it("ignores height shrink when soft keyboard is open", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 700 }, true, {
        width: 800,
        height: 1280,
      })
    ).toBe("normal");
  });

  it("handles fallback rotation without screen dimensions", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 800 }, true)
    ).toBe("rotation");
  });

  it("treats small layout fluctuations within thresholds as normal", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 1240 }, false, {
        width: 800,
        height: 1280,
      })
    ).toBe("normal");
  });
});
