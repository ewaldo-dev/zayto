import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { AnswerVerdict } from "../../../src/features/quiz/components/AnswerVerdict";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

let mockHeight = 568;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 320, height: mockHeight, scale: 2, fontScale: 1.5 }),
}));

const SENTENCE = {
  serto: "ܫܠܳܡܳܐ ܐܰܚܘܢܝ",
  latin: "Šlomo aḥuni",
  mode: "dual" as const,
};
const LATIN = { latin: "aṯën", mode: "latin_only" as const };
const styleOf = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe("AnswerVerdict", () => {
  beforeEach(() => {
    mockHeight = 568;
  });

  test("shows only the verdict when there is nothing new to tell", async () => {
    const view = await render(<AnswerVerdict isCorrect={false} verdictNl="Niet goed" />);
    expect(view.getByText("Niet goed")).toBeTruthy();
    expect(view.queryByTestId("answer-verdict-detail")).toBeNull();
    expect(view.getByTestId("answer-verdict").props.accessibilityLabel).toBe("Niet goed");
  });

  test.each([
    [true, "Goed!"],
    [false, "Niet goed"],
  ])(
    "correct=%s centers the verdict without repeating the icon of the answer",
    async (ok, text) => {
      const view = await render(<AnswerVerdict isCorrect={ok} />);
      expect(styleOf(view.getByText(text)).textAlign).toBe("center");
      expect(JSON.stringify(view.toJSON())).not.toMatch(/RNSVG/);
    }
  );

  test.each([
    [false, "Niet goed", LATIN, "Niet goed. aṯën"],
    [
      true,
      "Bijna exact!",
      { latin: "Officiële spelling: šlomo", mode: "latin_only" as const },
      "Bijna exact! Officiële spelling: šlomo",
    ],
  ])(
    "correct=%s: %s sits above a full-width detail in the normal text color",
    async (isCorrect, verdictNl, detail, spoken) => {
      const view = await render(
        <AnswerVerdict isCorrect={isCorrect} verdictNl={verdictNl} detail={detail} />
      );
      expect(view.getByText(verdictNl)).toBeTruthy();
      expect(styleOf(view.getByText(detail.latin))).toMatchObject({
        color: buildSuryoyeTheme("light").textPrimary,
        textAlign: "center",
      });
      const box = styleOf(view.getByTestId("answer-verdict-detail"));
      expect(box.alignSelf).toBe("stretch");
      expect(box.marginLeft ?? box.paddingLeft).toBeUndefined();

      const region = view.getByTestId("answer-verdict");
      expect(region.props).toMatchObject({
        accessible: true,
        accessibilityLiveRegion: "polite",
        accessibilityLabel: spoken,
      });
    }
  );

  test("reads Latin aloud while only Serto is visible", async () => {
    const view = await render(
      <AnswerVerdict
        isCorrect={false}
        verdictNl="Niet goed"
        detail={{ ...SENTENCE, mode: "serto_only" }}
      />
    );
    expect(view.queryByText(SENTENCE.latin)).toBeNull();
    expect(view.getByText(`\u2009${SENTENCE.serto}\u2009`)).toBeTruthy();
    expect(view.getByTestId("answer-verdict").props.accessibilityLabel).toBe(
      `Niet goed. ${SENTENCE.latin}`
    );
  });

  test.each([
    [568, 199],
    [800, 280],
  ])("at %s dp high the detail stops at %s dp and scrolls visibly", async (height, maxHeight) => {
    mockHeight = height;
    const view = await render(
      <AnswerVerdict isCorrect={false} verdictNl="Niet goed" detail={SENTENCE} />
    );
    const detail = view.getByTestId("answer-verdict-detail");
    expect(styleOf(detail).maxHeight).toBe(maxHeight);
    expect(detail.props).toMatchObject({
      showsVerticalScrollIndicator: true,
      persistentScrollbar: true,
      nestedScrollEnabled: true,
    });
  });
});
