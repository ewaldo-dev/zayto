import React from "react";
import { Text } from "react-native";
import { render } from "@testing-library/react-native";
import { resolvePillColors } from "@suryoye-ui";
import { DashboardHeader } from "../../../src/features/dashboard/components/DashboardHeader";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockCreateElement = React.createElement;
const mockText = Text;

jest.mock("lucide-react-native", () => ({
  Check: ({ color }: { color: string }) =>
    mockCreateElement(mockText, { testID: "streak-check" }, color),
  Flame: ({ color }: { color: string }) =>
    mockCreateElement(mockText, { testID: "streak-flame" }, color),
  Settings: () => null,
}));

const theme = buildSuryoyeTheme("light");

function renderHeader(currentStreak: number, practicedToday: boolean) {
  return render(
    <DashboardHeader
      totalXp={300}
      currentStreak={currentStreak}
      practicedToday={practicedToday}
      latinOnlyGreeting
      onOpenSettings={jest.fn()}
    />
  );
}

describe("DashboardHeader streak pill", () => {
  test("turns olive with a check once today counts", async () => {
    const view = await renderHeader(5, true);
    expect(view.getByLabelText("Reeks van 5 dagen, vandaag actief")).toBeTruthy();
    expect(view.getByTestId("streak-check").props.children).toBe(theme.oliveText);
    expect(view.getByTestId("streak-flame").props.children).toBe(
      resolvePillColors("olive", theme).text
    );
  });

  test("stays gold without a check while today is still open", async () => {
    const view = await renderHeader(1, false);
    expect(view.getByLabelText("Reeks van 1 dag, vandaag nog niet geoefend")).toBeTruthy();
    expect(view.queryByTestId("streak-check")).toBeNull();
    expect(view.getByTestId("streak-flame").props.children).toBe(
      resolvePillColors("gold", theme).text
    );
  });
});
