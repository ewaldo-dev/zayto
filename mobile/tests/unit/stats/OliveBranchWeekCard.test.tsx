import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { HeatmapDayCell } from "../../../src/core/db/repositories";
import { OliveBranchWeekCard } from "../../../src/features/stats/components/OliveBranchWeekCard";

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
    dateIso: "2026-04-07",
    xpEarned: 30,
    reviewsCompleted: 4,
    studySeconds: 60,
    intensity: 2,
  },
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
    const { getByText, getAllByRole } = await render(
      <OliveBranchWeekCard
        cells={SAMPLE_CELLS}
        coveredDates={[]}
        summary={{
          totalXp: 110,
          totalStudySeconds: 240,
          activeDays: 2,
          defaultSelectedIndex: 1,
        }}
      />
    );

    const titleNode = getByText("Deze week");
    const metaNode = getByText("110 XP (4 min)");
    const dayNode = getByText("Woensdag (vandaag)");
    const statsNode = getByText("80 XP, 3 min");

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

    // Day columns must stay fluid on 320px screens and avoid horizontal hitSlop overlap
    const dayButtons = getAllByRole("button");
    expect(StyleSheet.flatten(dayButtons[0].props.style).minWidth).toBe(0);
    expect(dayButtons[0].props.hitSlop).toEqual({ top: 8, bottom: 8, left: 0, right: 0 });
  });

  test("manages selected day locally without requiring parent state", async () => {
    const { getByText, getByLabelText } = await render(
      <OliveBranchWeekCard
        cells={SAMPLE_CELLS}
        coveredDates={[]}
        summary={{
          totalXp: 110,
          totalStudySeconds: 240,
          activeDays: 2,
          defaultSelectedIndex: 1,
        }}
      />
    );

    expect(getByText("Woensdag (vandaag)")).toBeTruthy();
    await fireEvent.press(getByLabelText("Dinsdag, 30 XP"));
    expect(getByText("Dinsdag")).toBeTruthy();
    expect(getByText("30 XP, 1 min")).toBeTruthy();
  });

  test("disables day selection and shows inviting empty state with Start les action when totalXp is 0", async () => {
    const onStartLesson = jest.fn();
    const { getByText, getByLabelText } = await render(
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
        coveredDates={[]}
        summary={{
          totalXp: 0,
          totalStudySeconds: 0,
          activeDays: 0,
          defaultSelectedIndex: 0,
        }}
        onStartLesson={onStartLesson}
      />
    );

    const dayNode = getByLabelText("Woensdag, Nog niet geoefend");
    expect(dayNode.props.accessibilityState?.disabled).toBe(true);

    expect(getByText("Plant je eerste olijfblaadje vandaag")).toBeTruthy();
    fireEvent.press(getByText("Start les"));
    expect(onStartLesson).toHaveBeenCalledTimes(1);
  });

  test("a correct retry without points already ends the empty week", async () => {
    const { queryByText } = await render(
      <OliveBranchWeekCard
        cells={[
          {
            dateIso: "2026-04-08",
            xpEarned: 0,
            reviewsCompleted: 1,
            studySeconds: 4,
            intensity: 1,
          },
        ]}
        coveredDates={[]}
        summary={{ totalXp: 0, totalStudySeconds: 4, activeDays: 1, defaultSelectedIndex: 0 }}
      />
    );
    expect(queryByText("Plant je eerste olijfblaadje vandaag")).toBeNull();
  });

  test("tells a screen reader the same about a covered day as the screen does", async () => {
    const { getByLabelText, queryByLabelText } = await render(
      <OliveBranchWeekCard
        cells={[
          {
            dateIso: "2026-04-07",
            xpEarned: 0,
            reviewsCompleted: 0,
            studySeconds: 0,
            intensity: 0,
          },
          SAMPLE_CELLS[0],
        ]}
        coveredDates={["2026-04-07"]}
        summary={{ totalXp: 20, totalStudySeconds: 60, activeDays: 1, defaultSelectedIndex: 1 }}
      />
    );
    expect(getByLabelText("Dinsdag, Rustdag, je reeks loopt door")).toBeTruthy();
    expect(queryByLabelText("Dinsdag, 0 XP")).toBeNull();
  });

  test("explains days without points as rest day, short practice, or no practice", async () => {
    const emptyDay = { xpEarned: 0, reviewsCompleted: 0, studySeconds: 0, intensity: 0 } as const;
    const { getByText, getByLabelText, queryByText } = await render(
      <OliveBranchWeekCard
        cells={[
          { ...emptyDay, dateIso: "2026-04-05" },
          { ...emptyDay, dateIso: "2026-04-06", studySeconds: 8 },
          SAMPLE_CELLS[0],
          { ...emptyDay, dateIso: "2026-04-08" },
          { ...emptyDay, dateIso: "2026-04-09" },
        ]}
        summary={{ totalXp: 30, totalStudySeconds: 68, activeDays: 1, defaultSelectedIndex: 4 }}
        coveredDates={["2026-04-08"]}
      />
    );

    expect(getByText("Nog niet geoefend")).toBeTruthy();
    await fireEvent.press(getByLabelText("Zondag, Niet geoefend"));
    expect(getByText("Niet geoefend")).toBeTruthy();
    await fireEvent.press(getByLabelText("Maandag, Kort geoefend"));
    expect(getByText("Kort geoefend")).toBeTruthy();
    await fireEvent.press(getByLabelText("Woensdag, Rustdag, je reeks loopt door"));
    expect(getByText("Rustdag, je reeks loopt door")).toBeTruthy();
    await fireEvent.press(getByLabelText("Dinsdag, 30 XP"));
    expect(queryByText(/vragen/)).toBeNull();
  });

  test("uses the flat shared card shell", async () => {
    const { toJSON } = await render(
      <OliveBranchWeekCard
        cells={SAMPLE_CELLS}
        coveredDates={[]}
        summary={{ totalXp: 110, totalStudySeconds: 240, activeDays: 2, defaultSelectedIndex: 1 }}
      />
    );
    const style = StyleSheet.flatten(toJSON()?.props.style);
    expect(style.borderRadius).toBe(16);
    expect(style.shadowColor).toBeUndefined();
  });
});
