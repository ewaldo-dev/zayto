import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { ParadigmEntry } from "../../../src/core/db/repositories/ParadigmRepository";
import { ParadigmSummaryView } from "../../../src/features/paradigms/components/ParadigmSummaryView";
import { useAppStore } from "../../../src/store/useAppStore";

const mockOlive = jest.fn();
jest.mock("../../../src/components/suryoye-ui/display/OliveCelebration", () => ({
  OliveCelebration: (props: unknown) => {
    mockOlive(props);
    return null;
  },
}));

const entry = {
  paradigm: { id: "par", kind: "verb", nameNl: "werken", tense: "present" },
  forms: [],
} as unknown as ParadigmEntry;
const item = (person: string, labelNl: string, suraytLat: string, isKnown: boolean) => ({
  form: { person, suraytLat, suraytSerto: "\u0725\u0718\u0715" } as never,
  labelNl,
  isKnown,
});
const result = {
  forms: [item("1sg_m", "ik (man)", "cowadno", true), item("2sg", "jij", "cawdat", false)],
  knownCount: 1,
  previousKnownCount: 0,
};

const renderSummary = (isEarned: boolean, onDone = jest.fn()) =>
  render(
    <ParadigmSummaryView
      entry={entry}
      result={result}
      nextReviewNl="Komt morgen terug in Oefenen"
      isEarned={isEarned}
      sessionXp={45}
      showSerto
      onDone={onDone}
    />
  );

describe("ParadigmSummaryView", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ todayXp: 60, dailyGoalXp: 80 });
  });

  test("shows each form with its result, in words too", async () => {
    const onDone = jest.fn();
    const view = await renderSummary(true, onDone);
    expect(view.getByText("Rijtje geoefend!")).toBeTruthy();
    expect(view.getByText("werken, tegenwoordige tijd")).toBeTruthy();
    expect(view.getByText("1 van 2 goed")).toBeTruthy();
    expect(view.getByLabelText("ik (man): cowadno. Goed")).toBeTruthy();
    expect(view.getByLabelText("jij: cawdat. Nog oefenen")).toBeTruthy();
    expect(view.getByText("+45 XP, 60 / 80 XP")).toBeTruthy();
    expect(view.getByText("Komt morgen terug in Oefenen")).toBeTruthy();
    await fireEvent.press(view.getByTestId("paradigm-summary-done-btn"));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test("puts the day and the button above the paradigm", async () => {
    useAppStore.setState({ practicedToday: true, currentStreak: 5 });
    const text = JSON.stringify((await renderSummary(true)).toJSON());
    const order = [
      "Komt morgen terug",
      "reeks van 5 dagen",
      "Dagdoel",
      "Ga zo door",
      "Jouw rijtje",
    ];
    const positions = order.map((label) => text.indexOf(label));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  test("leaps when this lesson reached the daily goal", async () => {
    useAppStore.setState({ todayXp: 90 });
    await renderSummary(true);
    expect(mockOlive.mock.calls[0][0].timeline).toBe("leap");
  });

  test("stays calm after a weak round", async () => {
    const view = await renderSummary(false);
    expect(view.getByText("Rijtje afgerond")).toBeTruthy();
    expect(view.getByText("Ik blijf oefenen")).toBeTruthy();
    expect(mockOlive).not.toHaveBeenCalled();
  });
});
