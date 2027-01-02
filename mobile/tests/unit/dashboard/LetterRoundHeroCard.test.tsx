import { fireEvent, render } from "@testing-library/react-native";
import type { LearningNextAction } from "../../../src/engine/learningProgress";
import { findScriptRound } from "../../../src/features/alphabet/engine/scriptRounds";
import { LetterRoundHeroCard } from "../../../src/features/dashboard/components/LetterRoundHeroCard";
import { makeLesson } from "../engine/learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("expo-router", () => ({ useIsFocused: () => true }));

const round = findScriptRound("script_04_forms_begadkefat", 2)!;
const signs = [
  { id: "a", sertoMain: "\u0713\u0742", soundDisplay: "ġ" },
  { id: "b", sertoMain: "\u071f\u0742", soundDisplay: "x" },
];
const handlers = { onOpenScriptLesson: jest.fn(), onOpenStep: jest.fn() };
const renderCard = (alternative?: LearningNextAction) =>
  render(
    <LetterRoundHeroCard round={round} signs={signs} alternative={alternative} {...handlers} />
  );

beforeEach(() => jest.clearAllMocks());

test("shows every sign of this round and opens exactly this round", async () => {
  const view = await renderCard();
  for (const { soundDisplay } of signs) expect(view.getByText(soundDisplay)).toBeTruthy();
  await fireEvent.press(view.getByText("3 extra tekens"));
  expect(handlers.onOpenScriptLesson).toHaveBeenCalledWith(round.lessonId, round);
  expect(view.queryByText("Liever woorden")).toBeNull();
});

test("the words stay one tap away, and a ready exam is named", async () => {
  const lesson = makeLesson(2);
  const words = await renderCard({ kind: "lesson", lesson } as LearningNextAction);
  await fireEvent.press(words.getByText("Liever woorden"));
  expect(handlers.onOpenStep).toHaveBeenCalledWith({
    pathname: "/lesson/[id]",
    params: { id: lesson.id },
  });
  expect(handlers.onOpenScriptLesson).not.toHaveBeenCalled();
  await words.unmount();
  const examKey = `chapter_${lesson.id}`;
  const exam = await renderCard({ kind: "chapter_exam", lesson, examKey } as LearningNextAction);
  expect(exam.getByText("Naar hoofdstuktoets")).toBeTruthy();
});
