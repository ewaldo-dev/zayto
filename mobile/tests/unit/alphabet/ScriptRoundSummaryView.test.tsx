import { fireEvent, render } from "@testing-library/react-native";
import { ScriptRoundSummaryView } from "../../../src/features/alphabet/components/ScriptRoundSummaryView";
import type { ScriptLessonSummaryMeta } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";

jest.mock("expo-router", () => ({
  useNavigation: () => ({ isFocused: () => true, addListener: () => () => undefined }),
}));
jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPronunciation: jest.fn(), subscribe: () => () => undefined },
}));
jest.mock("../../../src/components/audio/BoundAudioIconButton", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    BoundAudioIconButton: ({ accessibilityLabel }: { accessibilityLabel: string }) => (
      <Text>{accessibilityLabel}</Text>
    ),
  };
});

const word = (id: string, audioUrl: string | null) => ({
  id,
  suraytLat: id,
  suraytSerto: "\u0710\u0712",
  translationNl: `${id} nl`,
  audioUrl,
  audioAltUrl: null,
});
const WORD_STEP = { labelNl: "Verder met woorden", href: "/x" };
const SIGNS = [{ id: "a", sertoMain: "\u0710", soundDisplay: "a" }];

function setup(outcome: object, meta: Partial<ScriptLessonSummaryMeta> = {}) {
  const handlers = { onNext: jest.fn(), onRestart: jest.fn(), onBack: jest.fn() };
  const summaryMeta = {
    accuracyPct: 100,
    passed: true,
    isSaved: true,
    wasAlreadyPassed: false,
    isEarned: true,
    earnedXp: 20,
    requirement: { level: "normal", correct: 2, total: 6 },
    roundOutcome: {
      opened: { shown: [], otherCount: 0 },
      known: { titleNl: "Je kent nu 3 letters", remainingNl: "Nog 19 letters te gaan" },
      next: WORD_STEP,
      isNextWords: true,
      ...outcome,
    },
    ...meta,
  } as never;
  return render(
    <ScriptRoundSummaryView summaryMeta={summaryMeta} signs={SIGNS} {...handlers} />
  ).then((view) => ({ ...view, ...handlers }));
}

test("shows the opened words, and a sound button only where there is a recording", async () => {
  const view = await setup({
    opened: { shown: [word("emo", "emo.mp3"), word("abo", null)], otherCount: 5 },
  });
  expect(view.getByText("Nu kun je dit lezen")).toBeTruthy();
  expect(view.getByText("emo, emo nl")).toBeTruthy();
  expect(view.getByText("Luister naar emo")).toBeTruthy();
  expect(view.queryByText("Luister naar abo")).toBeNull();
  expect(view.getByText("en 5 andere woorden")).toBeTruthy();
  await fireEvent.press(view.getByText("Verder met woorden"));
  expect(view.onNext).toHaveBeenCalledTimes(1);
  await fireEvent.press(view.getByText("Terug naar leerpad"));
  expect(view.onBack).toHaveBeenCalledTimes(1);
});

test("shows the letters of the round when no word opened", async () => {
  const view = await setup({});
  expect(view.getByText("Je kent nu 3 letters")).toBeTruthy();
  expect(view.getByText("Nog 19 letters te gaan")).toBeTruthy();
  expect(view.getByText(/\u0710/)).toBeTruthy();
  expect(view.queryByText(/andere/)).toBeNull();
});

test("a failed round asks for another try and offers words below it", async () => {
  const view = await setup({}, { passed: false, isEarned: false });
  expect(view.getByText("Nog niet behaald")).toBeTruthy();
  expect(view.queryByText("Je kent nu 3 letters")).toBeNull();
  await fireEvent.press(view.getByText("Opnieuw proberen"));
  expect(view.onRestart).toHaveBeenCalledTimes(1);
  await fireEvent.press(view.getByText("Liever woorden"));
  expect(view.onNext).toHaveBeenCalledTimes(1);
  expect(view.getByText("Terug naar leerpad")).toBeTruthy();
});
