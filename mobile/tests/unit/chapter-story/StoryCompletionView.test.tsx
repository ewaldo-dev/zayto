import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { StoryCompletionView } from "../../../src/features/chapter-story/components/StoryCompletionView";
import { useStoreReviewPrompt } from "../../../src/features/store-review/hooks/useStoreReviewPrompt";
import type { StoryCompletionResult } from "../../../src/core/db/repositories";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("../../../src/features/store-review/hooks/useStoreReviewPrompt", () => ({
  useStoreReviewPrompt: jest.fn(),
}));

function buildProps() {
  return {
    storyTitleNl: "Op reis",
    totalCount: 2,
    correctCount: 2,
    completionResult: { awardedXp: 25 } as StoryCompletionResult,
    onFinishToPath: jest.fn(),
    onOpenPostReview: jest.fn(),
    onRestartStory: jest.fn(),
  };
}

describe("StoryCompletionView", () => {
  test("shows a perfect result with XP and wires the three next steps", async () => {
    const props = buildProps();
    const { getByTestId, getByText } = await render(<StoryCompletionView {...props} />);
    // A ring around the badge shows as a half cup behind the olive.
    const olive = getByTestId("olive-celebration", { includeHiddenElements: true });
    expect(StyleSheet.flatten(olive.parent?.props.style)).not.toHaveProperty("borderWidth");
    expect(getByText("2 van 2 begripsvragen goed")).toBeTruthy();
    expect(getByText("+25 XP voor eerste afronding")).toBeTruthy();
    expect(getByText(/goed begrepen/)).toBeTruthy();
    expect(useStoreReviewPrompt).toHaveBeenLastCalledWith({
      eligible: true,
      moment: "chapter_story_perfect",
    });

    await fireEvent.press(getByText("Terug naar leerpad"));
    await fireEvent.press(getByText("Teruglezen met vertaling"));
    await fireEvent.press(getByText("Verhaal opnieuw oefenen"));
    expect(props.onFinishToPath).toHaveBeenCalledTimes(1);
    expect(props.onOpenPostReview).toHaveBeenCalledTimes(1);
    expect(props.onRestartStory).toHaveBeenCalledTimes(1);
  });

  test("stays encouraging after a mistake, without XP or a store review prompt", async () => {
    const { getByText, queryByText } = await render(
      <StoryCompletionView {...buildProps()} correctCount={1} completionResult={null} />
    );
    expect(getByText("1 van 2 begripsvragen goed")).toBeTruthy();
    expect(getByText(/Je hebt het hele verhaal doorgenomen/)).toBeTruthy();
    expect(queryByText(/XP voor eerste afronding/)).toBeNull();
    expect(useStoreReviewPrompt).toHaveBeenLastCalledWith(
      expect.objectContaining({ eligible: false })
    );
  });
});
