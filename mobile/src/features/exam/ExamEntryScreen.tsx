import React, { useCallback, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { examRepository, lessonRepository } from "../../core/db/repositories";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { evaluateExam } from "../../engine/examEngine";
import {
  getDisplayPhaseNumber,
  getShortLessonTitle,
  LEARNING_PHASES,
} from "../../engine/learningPathMeta";
import type { LearningProgressSnapshot } from "../../engine/learningProgress";
import { readLearningProgress } from "../../engine/learningProgressReader";
import { useAppStore } from "../../store/useAppStore";
import { ExamEarlyStartView } from "./components/ExamEarlyStartView";
import { parseStrictExamKey, type ParsedExamKey } from "./examAccessGuard";
import ExamScreen from "./ExamScreen";
import {
  buildEarlyStartOutcomesNl,
  buildRepeatStartOutcomesNl,
  EARLY_START_INTRO_NL,
  REPEAT_START_INTRO_NL,
  resolveExamEntryState,
} from "./model/examEntryModel";
import { tryRestoreExamSession } from "./model/examSessionRestore";

interface StartScreen {
  title: string;
  intro: string;
  outcomes: [string, string, string];
  startLabel: string;
}

interface ExamEntry {
  /** Null when the exam screen comes first. */
  start: StartScreen | null;
  /** Only read when it can decide something; the exam screen then reuses it. */
  progress?: LearningProgressSnapshot;
}

function buildExamTitleNl({ examType, targetId }: ParsedExamKey): string {
  if (examType === "phase") {
    const phaseId = Number(targetId);
    const phase = LEARNING_PHASES.find((p) => p.id === phaseId);
    return `Fasetoets ${getDisplayPhaseNumber(phaseId)}: ${phase?.title ?? ""}`;
  }
  const lesson = lessonRepository.getById(targetId);
  return lesson
    ? `Hoofdstuktoets: ${getShortLessonTitle(lesson.orderIndex, lesson.titleNl)}`
    : "Hoofdstuktoets";
}

function readEntry(examKey: string): ExamEntry {
  const parsed = parseStrictExamKey(examKey);
  if (!parsed) return { start: null };
  const { examLevel } = useAppStore.getState();
  const result = examRepository.getResult(examKey);
  const session = examRepository.getActiveSession(examKey);
  const status = {
    hasRestorableSession: session !== null && tryRestoreExamSession(session, evaluateExam) !== null,
    needsRemediation: Boolean(result?.needsRemediation),
    isPassed: Boolean(result?.passed),
  };
  if (result && resolveExamEntryState({ ...status, phase: null }) === "repeat_start") {
    return {
      start: {
        title: buildExamTitleNl(parsed),
        intro: REPEAT_START_INTRO_NL,
        outcomes: buildRepeatStartOutcomesNl(parsed.examType, examLevel, result),
        startLabel: parsed.examType === "chapter" ? "Start hoofdstuktoets" : "Start fasetoets",
      },
    };
  }
  // The full progress is expensive, and only a new phase exam can be early.
  if (parsed.examType === "chapter" || status.hasRestorableSession || status.needsRemediation) {
    return { start: null };
  }
  const progress = readLearningProgress();
  const { phases } = progress;
  const phase = phases.find((p) => p.phaseExamKey === examKey) ?? null;
  if (!phase || resolveExamEntryState({ ...status, phase }) !== "early_start") {
    return { start: null, progress };
  }
  return {
    start: {
      title: buildExamTitleNl(parsed),
      intro: EARLY_START_INTRO_NL,
      outcomes: buildEarlyStartOutcomesNl(phase, phase === phases[phases.length - 1], examLevel),
      startLabel: "Start fasetoets",
    },
    progress,
  };
}

/**
 * Entry of every Part 2 exam. Mounting `ExamScreen` starts the clock and stores a session, so an
 * early phase exam and a repeat first show their consequences and wait for a confirmation.
 */
export default function ExamEntryScreen() {
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const examKey = typeof key === "string" ? key : "";

  const { start, progress } = useMemo(() => readEntry(examKey), [examKey]);
  // The router can reuse this screen for another exam, so a confirmation belongs to one key.
  const [confirmedExamKey, setConfirmedExamKey] = useState<string | null>(null);
  const decidedExamKeyRef = useRef<string | null>(null);

  const decideOnce = useCallback(
    (action: () => void) => {
      if (decidedExamKeyRef.current === examKey) return;
      decidedExamKeyRef.current = examKey;
      action();
    },
    [examKey]
  );

  if (!start || confirmedExamKey === examKey) return <ExamScreen entryProgress={progress} />;

  return (
    <ExamEarlyStartView
      {...start}
      onStart={() => decideOnce(() => setConfirmedExamKey(examKey))}
      onBack={() => decideOnce(() => navigateBackOrReplace(router, "/(tabs)/learn"))}
    />
  );
}
