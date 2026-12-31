import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { SURYOYE_PALETTE, type SuryoyeTheme } from "../../../src/theme/colors";
import { OnboardingReadyStep } from "../../../src/features/onboarding/components/OnboardingReadyStep";

const LIGHT_THEME: SuryoyeTheme = { ...SURYOYE_PALETTE.light, isDark: false };
const hidden = { includeHiddenElements: true };

describe("OnboardingReadyStep", () => {
  test.each([
    ["beginner", "Je begint bij de basis van het Serto-schrift."],
    ["heritage", "Je koppelt bekende klanken direct aan het Serto-schrift."],
  ] as const)("tells a %s what comes next and asks nothing", async (profile, subtitle) => {
    const view = await render(<OnboardingReadyStep theme={LIGHT_THEME} profile={profile} />);
    expect(view.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(view.getByText(subtitle)).toBeTruthy();
    expect(view.getByText("Je eerste 7 letters")).toBeTruthy();
    expect(view.getByText("Ongeveer 2 minuten")).toBeTruthy();
    expect(view.queryAllByRole("radio")).toHaveLength(0);
    expect(view.queryAllByRole("switch")).toHaveLength(0);
  });

  test("shows the seven letters one by one, from right to left, also when the row wraps", async () => {
    const view = await render(<OnboardingReadyStep theme={LIGHT_THEME} profile="beginner" />);
    const letters = view.getAllByTestId("onboarding-letter", hidden);
    expect(letters.map((letter) => String(letter.props.children).trim())).toEqual([
      "ܐ",
      "ܒ",
      "ܓ",
      "ܕ",
      "ܗ",
      "ܘ",
      "ܙ",
    ]);
    for (const letter of letters) {
      expect(StyleSheet.flatten(letter.props.style).fontFamily).toBe(
        "NotoSansSyriacWestern-Regular"
      );
    }
    expect(
      StyleSheet.flatten(view.getByTestId("onboarding-letters", hidden).props.style)
    ).toMatchObject({ flexDirection: "row-reverse", flexWrap: "wrap" });
    // The line below already says what they are.
    expect(view.queryByTestId("onboarding-letters")).toBeNull();
  });
});
