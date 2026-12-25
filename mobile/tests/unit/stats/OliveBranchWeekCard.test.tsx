import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { HeatmapDayCell } from "../../../src/core/db/repositories";
import { OliveBranchWeekCard } from "../../../src/features/stats/components/OliveBranchWeekCard";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

jest.mock("lucide-react-native", () => ({
  ChevronRight: () => null,
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: () => null,
  Circle: () => null,
  Ellipse: () => null,
  Path: () => null,
}));

const SAMPLE_CELLS: HeatmapDayCell[] = [
  {
    dateIso: "2026-04-08",
    xpEarned: 80,
    reviewsCompleted: 10,
    studySeconds: 180,
    intensity: 3,
  },
];

describe("OliveBranchWeekCard", () => {
  test("applies shrink and wrap protection to header and detail bar texts for 320px and font scaling", async () => {
    const { getByText } = await render(
      <OliveBranchWeekCard
        cells={SAMPLE_CELLS}
        summary={{
          totalXp: 2312,
          totalStudySeconds: 4620,
          activeDays: 6,
          defaultSelectedIndex: 0,
        }}
        selectedIndex={0}
        onSelectDay={jest.fn()}
      />
    );

    const titleNode = getByText("Deze week");
    const metaNode = getByText("2312 XP (77 min)");
    const dayNode = getByText("Woensdag (vandaag)");
    const statsNode = getByText("80 XP, 10 vragen, 3 min");

    for (const node of [titleNode, metaNode, dayNode, statsNode]) {
      expect(node.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(node.props.style)).toMatchObject({
        flexShrink: 1,
        minWidth: 0,
      });
    }

    const headerStyle = StyleSheet.flatten(titleNode.parent?.props.style);
    const detailStyle = StyleSheet.flatten(dayNode.parent?.props.style);
    expect(headerStyle).toMatchObject({ flexWrap: "wrap" });
    expect(detailStyle).toMatchObject({ flexWrap: "wrap" });
    expect(StyleSheet.flatten(statsNode.props.style).fontVariant).toEqual(["tabular-nums"]);
  });

  test("shows inviting empty state with Start les action when totalXp is 0", async () => {
    const onStartLesson = jest.fn();
    const { getByText } = await render(
      <OliveBranchWeekCard
        cells={[
          {
            dateIso: "2026-04-08",
            xpEarned: 0,
            reviewsCompleted: 0,
            studySeconds: 0,
            intensity: 0,
          },
        ]}
        summary={{
          totalXp: 0,
          totalStudySeconds: 0,
          activeDays: 0,
          defaultSelectedIndex: 0,
        }}
        selectedIndex={0}
        onSelectDay={jest.fn()}
        onStartLesson={onStartLesson}
      />
    );

    expect(getByText("Plant je eerste olijfblaadje vandaag")).toBeTruthy();
    fireEvent.press(getByText("Start les"));
    expect(onStartLesson).toHaveBeenCalledTimes(1);
  });
});
