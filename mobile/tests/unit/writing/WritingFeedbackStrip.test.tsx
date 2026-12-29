import { render } from "@testing-library/react-native";
import { WritingFeedbackStrip } from "../../../src/features/writing/components/WritingFeedbackStrip";
import type { WritingEvaluationResult } from "../../../src/features/writing/model/writingTypes";

function buildEvaluation(
  tier: WritingEvaluationResult["tier"],
  totalScore: number
): WritingEvaluationResult {
  return {
    tier,
    totalScore,
    shapeScore: totalScore,
    diacriticScore: totalScore,
    feedbackNl: "Mooi gedaan.",
  } as WritingEvaluationResult;
}

describe("WritingFeedbackStrip", () => {
  test.each([
    ["pass", 92],
    ["close", 65],
    ["retry", 30],
  ] as const)("announces the %s score exactly once", async (tier, score) => {
    const { getAllByLabelText, queryByText, getByText } = await render(
      <WritingFeedbackStrip evaluation={buildEvaluation(tier, score)} hintTextNl="Hint" />
    );
    expect(getAllByLabelText(`${score}%, Mooi gedaan.`)).toHaveLength(1);
    // The visible pill stays on screen but is hidden from screen readers.
    expect(queryByText(`${score}%`)).toBeNull();
    expect(getByText(`${score}%`, { includeHiddenElements: true })).toBeTruthy();
  });

  test("adds earned XP to the pass label only", async () => {
    const { getByLabelText, queryByLabelText, rerender } = await render(
      <WritingFeedbackStrip
        evaluation={buildEvaluation("pass", 92)}
        hintTextNl="Hint"
        earnedXp={5}
      />
    );
    expect(getByLabelText("92%, Mooi gedaan., +5 XP")).toBeTruthy();

    await rerender(
      <WritingFeedbackStrip
        evaluation={buildEvaluation("close", 65)}
        hintTextNl="Hint"
        earnedXp={5}
      />
    );
    expect(queryByLabelText(/XP/)).toBeNull();
  });
});
