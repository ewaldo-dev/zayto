import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ExamResultRow, LessonWithProgress } from "../../../src/core/db/repositories";
import { formatChapterCountsNl } from "../../../src/engine/chapterCountsFormatter";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { buildEarlyStartOutcomesNl } from "../../../src/features/exam/model/examEntryModel";
import { LearnPathPartSection } from "../../../src/features/learning-path/components/LearnPathPartSection";
import {
  buildCurriculumParts,
  buildLearnPathHeaderSubtitle,
} from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import { buildScriptStops } from "../../../src/features/learning-path/engine/scriptStopsModel";
import { buildPassportStages } from "../../../src/features/stats/model/statsModel";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";
import { useRenewedPath } from "../../helpers/renewedPath";
import { makeExamResult, makeLesson } from "../engine/learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("expo-router", () => ({ useIsFocused: () => true }));
jest.mock("lucide-react-native", () => {
  const { Text } = jest.requireActual("react-native");
  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target
          ? target[name as keyof typeof target]
          : () => <Text testID={`icon-${String(name)}`} />,
    }
  );
});

beforeEach(() => useRenewedPath());
afterEach(() => jest.restoreAllMocks());

const LABEL = "Vóór je startpunt";
const KNOWN: Partial<LessonWithProgress> = { learnedWords: 10 };
const PASSED: Partial<LessonWithProgress> = { learnedWords: 10, examPassed: true };

function makeProgress(
  startPhaseId: number,
  overrides: Record<number, Partial<LessonWithProgress>> = {},
  results: Record<string, ExamResultRow> = {}
) {
  const lessons = Array.from({ length: 10 }, (_, i) => makeLesson(i + 1, overrides[i + 1]));
  const script = resolveScriptPhaseSummary({}, false, null);
  return resolveLearningProgress(lessons, results, [], 0, script, "speak", startPhaseId);
}

const renderPart = (progress: ReturnType<typeof makeProgress>, partIdx: number) =>
  render(
    <LearnPathPartSection
      part={buildCurriculumParts(progress)[partIdx]}
      activeLessonId={progress.activeLessonId}
      activePhaseExamKey={progress.activePhaseExamKey}
      isScriptGateActive={progress.isScriptGateActive}
      completedStories={{}}
      onTapChapter={jest.fn()}
      onTapChapterStory={jest.fn()}
      onTapPhaseExam={jest.fn()}
    />
  );

const expectNoDoneOrLockedLook = () => {
  for (const icon of ["Lock", "Check"]) expect(screen.queryByTestId(`icon-${icon}`)).toBeNull();
  expect(screen.queryByText(/toets|%|Overgeslagen|gehaald/)).toBeNull();
};

describe("the learning path before the start point", () => {
  it("folds a whole part into a calm row that says why and that it opens", async () => {
    await renderPart(makeProgress(103), 0);
    expect(screen.getByText(LABEL)).toBeTruthy();
    expect(screen.getByTestId("icon-ChevronDown")).toBeTruthy();
    expectNoDoneOrLockedLook();

    const row = screen.getByRole("button");
    expect(row.props.accessibilityLabel).toBe(
      `Eerste gesprekken (Deel 1), ${LABEL}. Tik om uit te klappen`
    );
    expect(row.props.accessibilityState).toMatchObject({ expanded: false });
    const style = StyleSheet.flatten(row.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(48);
    expect(style.borderColor).not.toBe(SURYOYE_PALETTE.light.olive);
    expect(style.opacity).toBe(1);
  });

  it("can be folded again with a labelled button", async () => {
    await renderPart(makeProgress(103), 0);
    await fireEvent.press(screen.getByRole("button"));
    const collapse = screen.getByLabelText("Deel 1: Eerste gesprekken inklappen");
    expect(collapse.props.accessibilityRole).toBe("button");
    await fireEvent.press(collapse);
    expect(screen.getByText("Eerste gesprekken (Deel 1)")).toBeTruthy();
  });

  it("the header names the start instead of a zero, until a chapter is passed", () => {
    const script = resolveScriptPhaseSummary({}, false, null);
    const header = (...args: Parameters<typeof makeProgress>) =>
      buildLearnPathHeaderSubtitle(makeProgress(...args), script);
    expect(header(103)).toBe("Je start bij hoofdstuk 5");
    expect(header(101)).toBe("0 van 10 hoofdstukken behaald");
    expect(header(103, { 5: PASSED })).toBe("1 van 10 hoofdstukken behaald");
  });

  it("folds only the phases before it inside the part with the start point", async () => {
    await renderPart(makeProgress(102), 0);
    const row = screen.getByLabelText(`Fase 1: Begroeten, ${LABEL}. Tik om uit te klappen`);
    expect(StyleSheet.flatten(screen.getByText("Fase 1: Begroeten").props.style).color).toBe(
      SURYOYE_PALETTE.light.textPrimary
    );
    expect(screen.getByText("FASE 2: FAMILIE")).toBeTruthy();

    await fireEvent.press(row);
    expect(screen.getByText("FASE 1: BEGROETEN")).toBeTruthy();
    expect(screen.getByText(LABEL)).toBeTruthy();
    // Only on the exam of the phase where the learner starts.
    expect(screen.getAllByText("Eerder doen")).toHaveLength(1);
    expect(screen.queryByText("Vergrendeld")).toBeNull();
    expect(screen.queryByText("Overgeslagen")).toBeNull();
  });

  it("shows no score or exam tag for known words, and keeps what was really passed", async () => {
    const progress = makeProgress(102, { 1: PASSED, 2: KNOWN });
    await renderPart(progress, 0);
    await fireEvent.press(screen.getByLabelText(/^Fase 1/));
    expect(screen.queryByText("Toets")).toBeNull();
    expect(screen.getByText("90%")).toBeTruthy();
    expect(buildCurriculumParts(progress)[0]).toMatchObject({ isFullyPassed: false });
  });

  it("does not fold the part that holds the start point or anything after it", () => {
    const parts = buildCurriculumParts(makeProgress(103));
    expect(parts.map((part) => part.isBeforeStart)).toEqual([true, false, false]);
  });
});

describe("the script beside a later start", () => {
  const summary = resolveScriptPhaseSummary({}, false, null);

  it("gets its own section when the next script lesson belongs to an earlier chapter", () => {
    expect(buildScriptStops(summary, "speak", makeProgress(103).phases)).toBeNull();
    expect(buildScriptStops(summary, "speak", makeProgress(101).phases)).not.toBeNull();
  });
});

it("the passport does not call those phases passed or locked", () => {
  const progress = makeProgress(103);
  const mastery = { learnedTotal: 0, totalItems: 38 } as never;
  const stages = buildPassportStages(progress, progress.scriptPhase!, mastery, {});
  expect(stages.slice(1).map((stage) => stage.status)).toEqual([
    "before_start",
    "before_start",
    "active",
    "upcoming",
    "upcoming",
  ]);
  expect(stages[1]).toMatchObject({ summaryMetaNl: LABEL, stampLabelNl: null });
});

it("counts chapters before the start point by their own name", () => {
  const counts = { passedChapters: 4, skippedChapters: 0, resumedChapters: 0 };
  expect(formatChapterCountsNl({ ...counts, beforeStartChapters: 6 })).toBe(
    "4 gehaald, 6 vóór je startpunt"
  );
  expect(formatChapterCountsNl({ ...counts, beforeStartChapters: 0 })).toBeNull();
});

it("the early exam of such a phase does not promise to open or skip anything", () => {
  const [phase] = makeProgress(103).phases;
  expect(buildEarlyStartOutcomesNl(phase, false, "normal")[1]).toBe(
    "Gehaald: deze fase telt als behaald, je startpunt blijft gelijk"
  );
});

it("a late finisher is not told that every chapter is passed", () => {
  const results = Object.fromEntries(
    [104, 105].map((id) => [`phase_${id}`, makeExamResult(`phase_${id}`)])
  );
  const progress = makeProgress(104, {}, results);
  const last = buildPassportStages(
    progress,
    progress.scriptPhase!,
    { learnedTotal: 0, totalItems: 38 } as never,
    results
  ).at(-1);
  expect(last?.showVocabOverview).toBe(true);
});
