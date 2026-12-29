import React from "react";
import { Text } from "react-native";
import { render } from "@testing-library/react-native";
import { ResultSummaryLayout } from "@suryoye-ui";

describe("ResultSummaryLayout", () => {
  test("renders hero, optional slots, and actions in fullscreen mode", async () => {
    const { getByTestId, getByText } = await render(
      <ResultSummaryLayout
        testID="summary-fullscreen"
        hero={<Text>Hero inhoud</Text>}
        stats={<Text>Stats inhoud</Text>}
        progress={<Text>Progress inhoud</Text>}
        dailyInlineStatus="Dagdoel bijna bereikt"
        actions={<Text>Actie knop</Text>}
      />
    );

    const root = getByTestId("summary-fullscreen");
    expect(root.type).toBe("RNCSafeAreaView");
    expect(getByText("Hero inhoud")).toBeTruthy();
    expect(getByText("Stats inhoud")).toBeTruthy();
    expect(getByText("Progress inhoud")).toBeTruthy();
    expect(getByText("Dagdoel bijna bereikt")).toBeTruthy();
    expect(getByText("Actie knop")).toBeTruthy();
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
