import React from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import { act, render } from "@testing-library/react-native";
import { Leaf, Target } from "lucide-react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { ResultSummaryLayout, StatusLine } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockIcon = (props: object) => <View {...props} />;
jest.mock("lucide-react-native", () => ({
  Leaf: (props: object) => mockIcon({ testID: "leaf", ...props }),
  Target: (props: object) => mockIcon({ testID: "target", ...props }),
}));

describe("ResultSummaryLayout", () => {
  test("renders hero, optional slots, and actions in fullscreen mode", async () => {
    const { getByTestId, getByText, toJSON } = await render(
      <ResultSummaryLayout
        testID="summary-fullscreen"
        hero={<Text>Hero inhoud</Text>}
        stats={<Text>Stats inhoud</Text>}
        progress={<Text>Progress inhoud</Text>}
        statusLines={[
          { icon: Leaf, text: "Vandaag actief, reeks van 5 dagen", reached: true },
          { icon: Target, text: "Dagdoel bijna bereikt", reached: false },
        ]}
        actions={<Text>Actie knop</Text>}
      />
    );

    expect(getByTestId("summary-fullscreen").type).toBe("View");
    expect(getByText("Hero inhoud")).toBeTruthy();
    expect(getByText("Stats inhoud")).toBeTruthy();
    expect(getByText("Progress inhoud")).toBeTruthy();
    const serialized = JSON.stringify(toJSON());
    const order = ["Progress inhoud", "Vandaag actief, reeks van 5 dagen", "Dagdoel bijna bereikt"];
    const positions = order.map((copy) => serialized.indexOf(copy));
    expect(positions[0]).toBeGreaterThan(-1);
    expect(positions[1]).toBeGreaterThan(positions[0]);
    expect(positions[2]).toBeGreaterThan(positions[1]);
    expect(getByText("Actie knop")).toBeTruthy();
  });

  test("has the insets in its first render, so the content does not jump", async () => {
    const view = await render(
      <SafeAreaInsetsContext.Provider value={{ top: 48, right: 0, bottom: 24, left: 0 }}>
        <ResultSummaryLayout testID="summary" hero={<Text>Hero</Text>} actions={null} />
      </SafeAreaInsetsContext.Provider>
    );
    expect(StyleSheet.flatten(view.getByTestId("summary").props.style)).toMatchObject({
      paddingTop: 48,
      paddingBottom: 24,
    });
    expect(JSON.stringify(view.toJSON())).not.toContain("RNCSafeAreaView");
  });

  test.each([
    [false, "saffronText"],
    [true, "oliveText"],
  ] as const)("the icon of a line with reached %s is %s", async (reached, token) => {
    const view = await render(<StatusLine icon={Leaf} text="Vandaag actief" reached={reached} />);
    expect(view.getByTestId("leaf").props.color).toBe(buildSuryoyeTheme("light")[token]);
    expect(view.getByText("Vandaag actief")).toBeTruthy();
  });

  test("a status line grows with the text, without cutting it off", async () => {
    const window = Dimensions.get("window");
    Dimensions.set({ window: { ...window, fontScale: 2 } });
    try {
      const view = await render(<StatusLine icon={Leaf} text="Vandaag actief" reached />);
      expect(view.getByTestId("leaf").props.size).toBe(28);
      expect(
        StyleSheet.flatten(view.getByText("Vandaag actief").props.style).lineHeight
      ).toBeUndefined();
    } finally {
      await act(async () => Dimensions.set({ window }));
    }
  });

  test("renders compact View without SafeAreaView or ScrollView when embedded", async () => {
    const { getByTestId, getByText, toJSON } = await render(
      <ResultSummaryLayout
        testID="summary-embedded"
        embedded
        hero={<Text>Bedankt</Text>}
        actions={<Text>Sluiten</Text>}
      />
    );

    const root = getByTestId("summary-embedded");
    expect(root.type).toBe("View");
    expect(root.props.style).toEqual(
      expect.objectContaining({
        width: "100%",
        alignItems: "center",
        paddingVertical: 12,
      })
    );
    expect(getByText("Bedankt")).toBeTruthy();
    expect(getByText("Sluiten")).toBeTruthy();
    expect(JSON.stringify(toJSON())).not.toMatch(/RCTScrollView|RNCSafeAreaView/);
  });
});
