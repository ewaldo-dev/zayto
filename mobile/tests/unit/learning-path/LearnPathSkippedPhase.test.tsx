import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { LearnPathPhaseSection } from "../../../src/features/learning-path/components/LearnPathPhaseSection";
import {
  buildCurriculumParts,
  buildPartMilestoneSubtitle,
  shouldCollapsePartByDefault,
} from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import { makeCourse16, makeExamResult } from "../engine/learningProgressFixtures";

// The active card draws lava, which pauses when its screen is out of view.
jest.mock("expo-router", () => ({ useIsFocused: () => true }));

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Award: () => null,
  BookOpen: () => null,
  Check: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  ClipboardCheck: () => null,
  Lock: () => null,
}));

const PASSED: Partial<LessonWithProgress> = { learnedWords: 10, totalWords: 10, examPassed: true };
const FULL_LABEL = "1 gehaald, 2 overgeslagen, 1 bezig, toets 85%";

function makeProgress(overrides: Record<number, Partial<LessonWithProgress>>, passedPhases = 0) {
  const results = Object.fromEntries(
    Array.from({ length: passedPhases }, (_, idx) => {
      const key = `phase_${idx + 1}`;
      return [key, makeExamResult(key)] as const;
    })
  );
  return resolveLearningProgress(makeCourse16(overrides), results, [], 0);
}

function renderPhase(progress: ReturnType<typeof makeProgress>, phaseIdx: number) {
  return render(
    <LearnPathPhaseSection
      phaseSummary={progress.phases[phaseIdx]}
      activeLessonId={progress.activeLessonId}
      activePhaseExamKey={progress.activePhaseExamKey}
      isScriptGateActive={progress.isScriptGateActive}
      completedStories={{}}
      onTapChapter={jest.fn()}
      onTapChapterStory={jest.fn()}
      onTapPhaseExam={jest.fn()}
    />
  );
}

describe("a phase with skipped chapters", () => {
  const skippedPhase = makeProgress(
    { 1: PASSED, 2: { learnedWords: 4 }, 3: { isResumed: true } },
    1
  );

  test("collapses with its counts and tells screen readers it can expand", async () => {
    const view = await renderPhase(skippedPhase, 0);
    expect(view.getByText(FULL_LABEL).props.numberOfLines).toBeUndefined();

    const header = view.getByRole("button");
    expect(header.props.accessibilityLabel).toContain(FULL_LABEL);
    expect(header.props.accessibilityState).toMatchObject({ expanded: false });
  });

  test("expanded: skipped and resumed chapters carry their status and are not dimmed", async () => {
    const view = await renderPhase(skippedPhase, 0);
    await fireEvent.press(view.getByRole("button"));

    expect(view.getAllByText("Overgeslagen")).toHaveLength(2);
    expect(view.getAllByText("Bezig")).toHaveLength(1);
    // A half-finished chapter that was skipped shows its status, not its old percentage.
    expect(view.queryByText("40%")).toBeNull();
    for (const label of view.getAllByText("Overgeslagen")) {
      const row = label.parent?.parent;
      expect(StyleSheet.flatten(row?.props.style).opacity).toBe(1);
    }

    const collapse = view.getByText("Inklappen").parent;
    expect(collapse?.props.accessibilityState).toMatchObject({ expanded: true });
    expect(collapse?.props.accessibilityLabel).toMatch(/^Fase 2: .+ inklappen$/);
  });

  test("a course part with only skipped chapters left collapses with honest counts", () => {
    const parts = buildCurriculumParts(makeProgress({ 1: PASSED, 2: { isResumed: true } }, 4));
    expect(shouldCollapsePartByDefault(parts[0])).toBe(true);
    expect(buildPartMilestoneSubtitle(parts[0])).toMatch(/^1 gehaald, 14 overgeslagen, 1 bezig, /);
  });
});

describe("the exam row of the current phase", () => {
  test("says the exam can be taken early instead of showing a lock", async () => {
    const view = await renderPhase(makeProgress({ 1: PASSED }), 0);
    expect(view.getByText("Eerder doen")).toBeTruthy();
    expect(view.queryByText("20 vragen")).toBeNull();
    expect(view.queryByText("Start")).toBeNull();
  });

  test("keeps the lock on the exam of a later phase", async () => {
    const view = await renderPhase(makeProgress({ 1: PASSED }), 1);
    expect(view.queryByText("Eerder doen")).toBeNull();
    expect(view.getByText("20 vragen")).toBeTruthy();
  });
});
