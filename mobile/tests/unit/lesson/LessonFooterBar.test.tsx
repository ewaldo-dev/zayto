import React from "react";
import { render } from "@testing-library/react-native";
import { LessonFooterBar } from "../../../src/features/lesson/components/LessonFooterBar";
import { useAppStore } from "../../../src/store/useAppStore";

const SENTENCE = {
  id: "s",
  suraytSerto: "ܫܠܳܡܳܐ ܐܰܚܘܢܝ",
  suraytLat: "Šlomo aḥuni",
  translationNl: "Dag broer",
};

const footer = (isLastCorrect: boolean, type: string) => (
  <LessonFooterBar
    step={{ type, sentence: SENTENCE, word: SENTENCE } as never}
    ctrl={{ isAnswered: true, isLastCorrect, lastEarnedXp: 0, feedbackNote: null } as never}
  />
);

describe("LessonFooterBar feedback", () => {
  beforeEach(() => {
    useAppStore.setState({ scriptMode: "latin_only" });
  });

  test.each(["dialogue_listen", "sentence_build"])(
    "%s shows the sentence after a mistake only, without translation or audio",
    async (type) => {
      const view = await render(footer(false, type));
      expect(view.getByText("Šlomo aḥuni")).toBeTruthy();
      expect(view.queryByText(/Dag broer/)).toBeNull();
      expect(view.queryByLabelText("Opnieuw luisteren")).toBeNull();

      await view.rerender(footer(true, type));
      expect(view.getByText("Goed!")).toBeTruthy();
      expect(view.queryByText("Šlomo aḥuni")).toBeNull();
    }
  );

  test("a translation question repeats nothing after a mistake", async () => {
    const view = await render(footer(false, "surayt_to_nl"));
    expect(view.getByTestId("answer-verdict").props.accessibilityLabel).toBe("Niet goed");
  });
});
