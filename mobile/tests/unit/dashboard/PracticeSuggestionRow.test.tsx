import { Dimensions, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { PracticeSuggestionRow } from "../../../src/features/dashboard/components/PracticeSuggestionRow";

const initialWindow = Dimensions.get("window");
const setFontScale = (fontScale: number) =>
  Dimensions.set({ window: { width: 320, height: 640, scale: 2, fontScale } });

afterEach(() => Dimensions.set({ window: initialWindow }));

const suggestion = { kind: "missed" as const, wordIds: ["w_1", "w_2"] };

test("is one button that says what it starts", async () => {
  const onPress = jest.fn();
  const { getAllByRole, getByText } = await render(
    <PracticeSuggestionRow suggestion={suggestion} onPress={onPress} />
  );
  const buttons = getAllByRole("button");
  expect(buttons).toHaveLength(1);
  expect(buttons[0].props.accessibilityLabel).toBe(
    "Oefen je 2 fouten. Van vandaag, ongeveer 1 minuut"
  );
  expect(getByText("Van vandaag, ± 1 min")).toBeTruthy();
  await fireEvent.press(buttons[0]);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("puts the icon in a rounded square", async () => {
  setFontScale(1);
  const { getByTestId } = await render(
    <PracticeSuggestionRow suggestion={suggestion} onPress={jest.fn()} />
  );
  expect(StyleSheet.flatten(getByTestId("practice-suggestion-icon").props.style)).toMatchObject({
    width: 40,
    height: 40,
    borderRadius: 12,
  });
});

test.each([
  [1, true],
  [1.29, true],
  [1.3, false],
  [1.5, false],
])("at text scale %d the icon shows: %s, and the text is never cut", async (scale, hasIcon) => {
  setFontScale(scale);
  const { queryByTestId, getByText } = await render(
    <PracticeSuggestionRow suggestion={suggestion} onPress={jest.fn()} />
  );
  expect(queryByTestId("practice-suggestion-icon") !== null).toBe(hasIcon);
  expect(getByText("Oefen je 2 fouten").props.numberOfLines).toBeUndefined();
});
