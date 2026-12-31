import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { render } from "@testing-library/react-native";
import { Flame, Target } from "lucide-react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { ResultSummaryLayout, StatusLine } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockIcon = (props: object) => <View {...props} />;
jest.mock("lucide-react-native", () => ({
  Flame: (props: object) => mockIcon({ testID: "flame", ...props }),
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
          { icon: Flame, text: "Vandaag actief, reeks van 5 dagen", reached: true },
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

  test("shows the shared flow bar only while more screens follow", async () => {
    const view = await render(<ResultSummaryLayout hero={null} actions={null} />);
    expect(view.queryByTestId("flow-progress-header")).toBeNull();
    await view.rerender(<ResultSummaryLayout hero={null} actions={null} flowProgressPct={66.7} />);
    expect(view.getByTestId("flow-progress-header")).toBeTruthy();
    expect(view.getByRole("progressbar", { name: "Voortgang" }).props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 67,
    });
  });

  test.each([
    [false, "saffronText"],
    [true, "oliveText"],
  ] as const)("the icon of a line with reached %s is %s", async (reached, token) => {
    const view = await render(<StatusLine icon={Flame} text="Vandaag actief" reached={reached} />);
    expect(view.getByTestId("flame").props.color).toBe(buildSuryoyeTheme("light")[token]);
    expect(view.getByText("Vandaag actief")).toBeTruthy();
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
