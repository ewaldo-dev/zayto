import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { NavRowCard } from "@suryoye-ui";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";
import { contrastRatio } from "../../helpers/contrast";

jest.mock("lucide-react-native", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    ChevronRight: () => createElement("View", { testID: "nav-chevron" }),
  };
});

describe("NavRowCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
  });

  test("is one button with a default chevron that leaves haptics to the caller", async () => {
    const onPress = jest.fn();
    const { getAllByRole, getByTestId } = await render(
      <NavRowCard onPress={onPress}>
        <Text>Grammatica</Text>
      </NavRowCard>
    );

    expect(getAllByRole("button")).toHaveLength(1);
    expect(getByTestId("nav-chevron")).toBeTruthy();

    await fireEvent.press(getAllByRole("button")[0]);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  test("renders leading content, a custom trailing node and the accessibility label", async () => {
    const { getByLabelText, getByText, queryByTestId } = await render(
      <NavRowCard
        onPress={jest.fn()}
        leading={<Text>Badge</Text>}
        trailing={<Text>Lees</Text>}
        accessibilityLabel="Open verhaal"
      >
        <Text>Titel</Text>
      </NavRowCard>
    );

    expect(getByLabelText("Open verhaal")).toBeTruthy();
    expect(getByText("Badge")).toBeTruthy();
    expect(getByText("Lees")).toBeTruthy();
    expect(queryByTestId("nav-chevron")).toBeNull();
  });

  test.each<ThemeMode>(["light", "dark"])(
    "draws accent borders with indicator tokens of at least 3:1 (%s)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const expected = [
        [undefined, theme.border],
        ["primary", theme.primaryIndicator],
        ["olive", theme.oliveIndicator],
      ] as const;

      for (const [accent, color] of expected) {
        const view = await render(
          <NavRowCard onPress={jest.fn()} accent={accent}>
            <Text>Rij</Text>
          </NavRowCard>
        );
        expect(StyleSheet.flatten(view.getByRole("button").props.style).borderColor).toBe(color);
        await view.unmount();
      }

      for (const color of [theme.primaryIndicator, theme.oliveIndicator]) {
        expect(contrastRatio(color, theme.surfaceElevated)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(color, theme.background)).toBeGreaterThanOrEqual(3);
      }
    }
  );
});
