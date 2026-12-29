import React from "react";
import { render } from "@testing-library/react-native";
import { ScriptLessonBottomDock } from "../../../src/features/alphabet/components/ScriptLessonBottomDock";

function renderDock(selectedId: string) {
  return render(
    <ScriptLessonBottomDock
      kind="quiz"
      canGoBackIntro={false}
      introCtaLabel="Verder"
      introCtaIsJoiningStep={false}
      selectedId={selectedId}
      correctOptionId="letter_a"
      explanationNl="Uitleg bij de letter."
      isLastStep={false}
      onStepBack={jest.fn()}
      onAdvance={jest.fn()}
    />
  );
}

describe("ScriptLessonBottomDock", () => {
  test("states a correct answer in text next to the explanation", async () => {
    const { getByText, queryByText } = await renderDock("letter_a");
    expect(getByText("Goed!")).toBeTruthy();
    expect(getByText("Uitleg bij de letter.")).toBeTruthy();
    expect(queryByText("Nog even oefenen")).toBeNull();
  });

  test("states a wrong answer in text next to the explanation", async () => {
    const { getByText, queryByText } = await renderDock("letter_b");
    expect(getByText("Nog even oefenen")).toBeTruthy();
    expect(getByText("Uitleg bij de letter.")).toBeTruthy();
    expect(queryByText("Goed!")).toBeNull();
  });
});
