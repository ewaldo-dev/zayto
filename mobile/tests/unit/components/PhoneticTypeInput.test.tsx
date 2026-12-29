import { StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { PhoneticTypeInput } from "../../../src/components/exercises/PhoneticTypeInput";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { RADII } from "../../../src/theme/tokens";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("lucide-react-native", () => ({
  X: () => null,
}));

describe("PhoneticTypeInput", () => {
  afterEach(async () => {
    await act(async () => {
      useAppStore.setState({ themeMode: "light" });
    });
  });

  const promptWord = {
    ...SAMPLE_WORDS[0],
    id: "w_u03_koat_e8270b",
    suraytLat: "koṯat",
    suraytSerto: "ܟܐܬ݂ܰܬ",
    translationNl: "jij komt",
  };

  test("renders prompt text full-width, non-selectable, and with explicit Android-safe lineHeight", async () => {
    const { getByText } = await render(
      <PhoneticTypeInput
        word={promptWord}
        isKeyboardVisible={false}
        disabled={false}
        onSubmit={jest.fn()}
      />
    );

    const promptNode = getByText("jij komt");
    expect(promptNode.props.selectable).toBe(false);

    const flattened = StyleSheet.flatten(promptNode.props.style);
    expect(flattened.width).toBe("100%");
    expect(flattened.lineHeight).toBeGreaterThanOrEqual(30);
    expect(flattened.includeFontPadding).toBe(true);
    expect(flattened.textAlign).toBe("center");
  });

  test("renders helper text without em dashes or middle dots in practice mode and hides it in exam mode", async () => {
    const practice = await render(
      <PhoneticTypeInput
        word={promptWord}
        isKeyboardVisible={false}
        disabled={false}
        onSubmit={jest.fn()}
      />
    );
    const helper = practice.getByText("Bijv. slomo of shlomo (accenten niet nodig)");
    expect(helper.props.children).not.toContain("\u2014");
    expect(helper.props.children).not.toContain("\u00B7");

    const exam = await render(
      <PhoneticTypeInput
        word={promptWord}
        isKeyboardVisible={false}
        disabled={false}
        examMode
        onSubmit={jest.fn()}
      />
    );
    expect(exam.queryByText(/accenten niet nodig/)).toBeNull();
  });

  test("evaluates and submits typed phonetic answer", async () => {
    const onSubmit = jest.fn();
    const { getByPlaceholderText, getByText } = await render(
      <PhoneticTypeInput
        word={promptWord}
        isKeyboardVisible={false}
        disabled={false}
        onSubmit={onSubmit}
      />
    );

    await fireEvent.changeText(getByPlaceholderText("Typ in Surayt..."), "kotat");
    await fireEvent.press(getByText("Controleer"));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      verdict: "exact",
      isCorrect: true,
    });
  });

  test.each(["light", "dark"] as const)(
    "uses a constant 1.5px rounded border with oliveText focus color and transparent Android underline (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const { getByPlaceholderText } = await render(
        <PhoneticTypeInput
          word={promptWord}
          isKeyboardVisible={false}
          disabled={false}
          onSubmit={jest.fn()}
        />
      );

      const input = getByPlaceholderText("Typ in Surayt...");
      expect(input.props.underlineColorAndroid).toBe("transparent");

      const rowStyle = () =>
        StyleSheet.flatten(input.parent?.props.style) as {
          borderRadius?: number;
          borderWidth?: number;
          borderColor?: string;
        };

      expect(rowStyle().borderRadius).toBe(RADII.inner);
      expect(rowStyle().borderWidth).toBe(1.5);
      expect(rowStyle().borderColor).toBe(theme.inputBorder);

      await fireEvent(input, "focus");
      expect(rowStyle().borderWidth).toBe(1.5);
      expect(rowStyle().borderColor).toBe(theme.oliveText);

      await fireEvent(input, "blur");
      expect(rowStyle().borderWidth).toBe(1.5);
      expect(rowStyle().borderColor).toBe(theme.inputBorder);
    }
  );

  test("compacts the prompt card when the screen reports an open keyboard", async () => {
    const baseProps = { word: promptWord, disabled: false, onSubmit: jest.fn() };
    const { getByText, rerender } = await render(
      <PhoneticTypeInput {...baseProps} isKeyboardVisible={false} />
    );
    const cardStyle = () => StyleSheet.flatten(getByText("jij komt").parent?.props.style);
    expect(cardStyle().marginBottom).toBe(16);
    await rerender(<PhoneticTypeInput {...baseProps} isKeyboardVisible />);
    expect(cardStyle().marginBottom).toBe(10);
  });
});
