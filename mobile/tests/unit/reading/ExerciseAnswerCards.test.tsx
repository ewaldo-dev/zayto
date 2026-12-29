import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { ExerciseRowItem, LessonExerciseItem } from "../../../src/core/db/repositories";
import { ExerciseFocusView } from "../../../src/features/reading/components/ExerciseFocusView";
import { GroupedGrammarCard } from "../../../src/features/reading/components/GroupedGrammarCard";
import { OpenQuestionCard } from "../../../src/features/reading/components/OpenQuestionCard";
import type { TrackableExerciseItem } from "../../../src/features/reading/model/readingExerciseModel";

function makeRow(extra: Partial<ExerciseRowItem>): ExerciseRowItem {
  return { cells: ["prompt"], audioCandidates: [], ...extra };
}

function makeExercise(
  layout: LessonExerciseItem["layout"],
  items: ExerciseRowItem[]
): LessonExerciseItem {
  return {
    id: `ex_${layout}`,
    lessonId: null,
    sourceSection: "1",
    exerciseNumber: 1,
    instructionNl: "Vul in.",
    layout,
    items,
  };
}

function focusItems(exercise: LessonExerciseItem): TrackableExerciseItem[] {
  return exercise.items.map((row, rowIndex) => ({
    qKey: `${exercise.id}_${rowIndex}`,
    tabKey: "A",
    exercise,
    row,
    rowIndex,
    itemOrdinalInExercise: rowIndex + 1,
    totalItemsInExercise: exercise.items.length,
  }));
}

const focusProps = {
  onChangeIndex: jest.fn(),
  progressMap: {},
  filterMode: "all" as const,
  scriptMode: "both" as const,
  showAllNl: true,
  onSetStatus: jest.fn(),
  onOpenStoryParagraph: jest.fn(),
};

const groupedProps = {
  progressMap: {},
  filterMode: "all" as const,
  showAllNl: true,
  onSetStatus: jest.fn(),
  onOpenStoryParagraph: jest.fn(),
  onOpenGrammarTerm: jest.fn(),
};

const openProps = {
  qKey: "q",
  showAllNl: true,
  onSetStatus: jest.fn(),
  onOpenStoryParagraph: jest.fn(),
};

describe("reading exercise cards with ExerciseAnswerBlock", () => {
  test("A9: focus view offers no reveal button without an answer or background note", async () => {
    const exercise = makeExercise("questions", [makeRow({ questionNl: "Wie?" })]);
    const { queryByText } = await render(
      <ExerciseFocusView {...focusProps} items={focusItems(exercise)} activeIndex={0} />
    );

    expect(queryByText("Toon antwoord")).toBeNull();
  });

  test("A9: focus view follows the script mode and keeps background-only rows", async () => {
    const latinOnly = makeExercise("questions", [makeRow({ answerLat: "bayto" })]);
    const serto = await render(
      <ExerciseFocusView
        {...focusProps}
        scriptMode="serto"
        items={focusItems(latinOnly)}
        activeIndex={0}
      />
    );
    expect(serto.queryByText("Toon antwoord")).toBeNull();

    const background = makeExercise("questions", [makeRow({ backgroundNoteNl: "Context." })]);
    const view = await render(
      <ExerciseFocusView {...focusProps} items={focusItems(background)} activeIndex={0} />
    );
    await fireEvent.press(view.getByText("Toon antwoord"));
    expect(view.getByText("Context.")).toBeTruthy();
    expect(view.queryByTestId("exercise-answer-block")).toBeNull();
  });

  test("A10: focus view hides the answer again on the next item", async () => {
    const exercise = makeExercise("questions", [
      makeRow({ answerNl: "Eerste" }),
      makeRow({ answerNl: "Tweede" }),
    ]);
    const items = focusItems(exercise);
    const view = await render(<ExerciseFocusView {...focusProps} items={items} activeIndex={0} />);
    await fireEvent.press(view.getByText("Toon antwoord"));
    expect(view.getByText("Eerste")).toBeTruthy();

    await view.rerender(<ExerciseFocusView {...focusProps} items={items} activeIndex={1} />);
    expect(view.queryByTestId("exercise-answer-block")).toBeNull();
  });

  test("A11: open question card reveals an answer that only has answer fields", async () => {
    const view = await render(
      <OpenQuestionCard
        {...openProps}
        scriptMode="both"
        row={makeRow({ answerFields: [{ labelNl: "Stam", latin: "šry" }] })}
      />
    );
    await fireEvent.press(view.getByText("Toon antwoord"));

    expect(view.getByText("Stam:")).toBeTruthy();
    expect(view.getByText("šry")).toBeTruthy();
  });

  test("A12: open answers are titled Modelantwoord in the list and in focus mode", async () => {
    const row = makeRow({ answerNl: "In Berlijn." });
    const card = await render(<OpenQuestionCard {...openProps} scriptMode="both" row={row} />);
    await fireEvent.press(card.getByText("Toon antwoord"));
    expect(card.getByText("Modelantwoord")).toBeTruthy();

    const focus = await render(
      <ExerciseFocusView
        {...focusProps}
        items={focusItems(makeExercise("questions", [row]))}
        activeIndex={0}
      />
    );
    await fireEvent.press(focus.getByText("Toon antwoord"));
    expect(focus.getByText("Modelantwoord")).toBeTruthy();
  });

  test.each(["grouped", "table"] as const)(
    "A12: %s grammar answers are titled Antwoord in the card and in focus mode",
    async (layout) => {
      const exercise = makeExercise(layout, [makeRow({ answerNl: "de huizen" })]);
      const card = await render(
        <GroupedGrammarCard {...groupedProps} scriptMode="both" exercise={exercise} />
      );
      await fireEvent.press(card.getByText("Toon antwoord"));
      expect(card.getByText("Antwoord")).toBeTruthy();
      expect(card.queryByText("Antwoordsleutel")).toBeNull();

      const focus = await render(
        <ExerciseFocusView {...focusProps} items={focusItems(exercise)} activeIndex={0} />
      );
      await fireEvent.press(focus.getByText("Toon antwoord"));
      expect(focus.getByText("Antwoord")).toBeTruthy();
    }
  );

  test("grammar card shows the worked example answer without a title", async () => {
    const exercise = makeExercise("grouped", [
      makeRow({ isExample: true, answerLat: "bayto" }),
      makeRow({ answerNl: "de huizen" }),
    ]);
    const { getByText, queryByText } = await render(
      <GroupedGrammarCard {...groupedProps} scriptMode="both" exercise={exercise} />
    );

    expect(getByText("bayto")).toBeTruthy();
    expect(queryByText("Antwoord")).toBeNull();
  });

  test("grammar card keeps self-evaluation reachable without a visible answer", async () => {
    const exercise = makeExercise("grouped", [makeRow({ answerLat: "bayto" })]);
    const { queryByText, getByLabelText } = await render(
      <GroupedGrammarCard {...groupedProps} scriptMode="serto" exercise={exercise} />
    );

    expect(queryByText("Toon antwoord")).toBeNull();
    expect(getByLabelText("Begrepen")).toBeTruthy();
  });
});
