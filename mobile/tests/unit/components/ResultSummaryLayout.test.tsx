import React from "react";
import { Text, View } from "react-native";
import { render } from "@testing-library/react-native";
import { ResultSummaryLayout } from "@suryoye-ui";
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
        statusLines={{
          activeToday: "Vandaag actief, reeks van 5 dagen",
          dailyGoal: { text: "Dagdoel bijna bereikt", reached: false },
        }}
        actions={<Text>Actie knop</Text>}
      />
    );

    const root = getByTestId("summary-fullscreen");
    expect(root.type).toBe("RNCSafeAreaView");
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

  test.each([
    [false, "saffronText"],
    [true, "oliveText"],
  ] as const)("an active day is olive, a goal with reached %s is %s", async (reached, token) => {
    const theme = buildSuryoyeTheme("light");
    const view = await render(
      <ResultSummaryLayout
        hero={null}
        statusLines={{ activeToday: "Vandaag actief", dailyGoal: { text: "Dagdoel", reached } }}
        actions={null}
      />
    );
    expect(view.getByTestId("flame").props.color).toBe(theme.oliveText);
    expect(view.getByTestId("target").props.color).toBe(theme[token]);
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
