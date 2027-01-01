import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { ActivePathCard } from "../../../src/features/learning-path/components/ActivePathCard";
import type { ActivePathCardTone } from "../../../src/features/learning-path/components/activePathCardModel";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

const HIDDEN = { includeHiddenElements: true };

describe("ActivePathCard decoration", () => {
  test("a terracotta card takes the terracotta lava", async () => {
    const view = await render(
      <ActivePathCard
        model={{ tone: "terracotta", titleNl: "Herkansing", accessibilityActionNl: "Oefen fouten" }}
        onPress={jest.fn()}
      />
    );
    const theme = buildSuryoyeTheme(
      useAppStore.getState().themeMode === "dark" ? "dark" : "light"
    );
    const tints = JSON.stringify(view.toJSON());

    expect(tints).toContain(theme.heroLavaClayWarm);
    expect(tints).not.toContain(theme.heroLavaWarm);
  });

  test.each<[ActivePathCardTone, boolean]>([
    ["primary", true],
    ["terracotta", true],
    ["saffron", false],
  ])("%s card has lava and glass rim: %s", async (tone, decorated) => {
    const view = await render(
      <ActivePathCard
        model={{ tone, titleNl: "Je eerste 7 letters", accessibilityActionNl: "Start les" }}
        onPress={jest.fn()}
      />
    );

    for (const id of ["lava", "glass-rim"]) {
      const layer = view.queryByTestId(id, HIDDEN);
      expect(layer !== null).toBe(decorated);
      if (layer) {
        expect(StyleSheet.flatten(layer.props.style).borderRadius).toBe(18);
      }
    }
  });
});

test("the screen in view lets the card lava move", async () => {
  const view = await render(
    <ActivePathCard
      model={{ tone: "primary", titleNl: "Les", accessibilityActionNl: "Start" }}
      onPress={jest.fn()}
    />
  );

  expect(JSON.stringify(view.toJSON())).toContain('"renderToHardwareTextureAndroid":true');
});
