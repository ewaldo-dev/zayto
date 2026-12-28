import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { StoryComprehensionView } from "../../../src/features/chapter-story/components/StoryComprehensionView";
import type { ShuffledStoryQuestion } from "../../../src/features/chapter-story/model/chapterStoryModel";

jest.mock("../../../src/features/store-review/hooks/useStoreReviewPrompt", () => ({
  useStoreReviewPrompt: jest.fn(),
}));

const MOCK_QUESTIONS: ShuffledStoryQuestion[] = [
  {
    id: "q1",
    promptNl: "Hoe reizen ze?",
    optionsNl: [
      "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran",
      "Met de trein vanuit Berlijn rechtstreeks naar Midyat",
    ],
    correctOptionNl:
      "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran",
    explanationNl: "In het verhaal vliegen ze eerst naar Diyarbakir.",
  },
];

describe("StoryComprehensionView", () => {
  test("renders options via QuizOptionList, handles selection, and shows explanation", async () => {
    const onSelectAnswer = jest.fn();
    const onAdvance = jest.fn();

    const { getByText, rerender, getAllByRole } = await render(
      <StoryComprehensionView
        storyTitleNl="Op reis"
        questions={MOCK_QUESTIONS}
        questionIndex={0}
        answersByQuestionId={{}}
        correctCount={0}
        isComplete={false}
        completionResult={null}
        onSelectAnswer={onSelectAnswer}
        onAdvance={onAdvance}
        onReturnToStory={jest.fn()}
        onFinishToPath={jest.fn()}
        onOpenPostReview={jest.fn()}
        onRestartStory={jest.fn()}
      />
    );

    await fireEvent.press(
      getByText(
        "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran"
      )
    );
    expect(onSelectAnswer).toHaveBeenCalledWith(
      "q1",
      "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran"
    );

    await rerender(
      <StoryComprehensionView
        storyTitleNl="Op reis"
        questions={MOCK_QUESTIONS}
        questionIndex={0}
        answersByQuestionId={{
          q1: "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran",
        }}
        correctCount={1}
        isComplete={false}
        completionResult={null}
        onSelectAnswer={onSelectAnswer}
        onAdvance={onAdvance}
        onReturnToStory={jest.fn()}
        onFinishToPath={jest.fn()}
        onOpenPostReview={jest.fn()}
        onRestartStory={jest.fn()}
      />
    );

    expect(getByText("Goed begrepen")).toBeTruthy();
    expect(getByText("In het verhaal vliegen ze eerst naar Diyarbakir.")).toBeTruthy();

    const optionButtons = getAllByRole("button").filter(
      (btn) => btn.props.accessibilityState?.disabled === true
    );
    expect(optionButtons).toHaveLength(2);
    onSelectAnswer.mockClear();
    await fireEvent.press(optionButtons[0]);
    expect(onSelectAnswer).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Afronden"));
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });
});
