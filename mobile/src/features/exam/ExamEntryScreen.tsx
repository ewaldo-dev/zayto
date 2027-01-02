import React, { useCallback, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { examRepository, lessonRepository } from "../../core/db/repositories";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import {
  evaluateExam,
  generateChapterExam,
  type GeneratedExam,
  generatePhaseExam,
} from "../../engine/examEngine";
import { formatExamEffortNl } from "../../core/config/examLevelOptions";
import {
  findLearningPhase,
  getLearningPath,
  getShortLessonTitle,
} from "../../engine/learningPathMeta";
import type { LearningProgressSnapshot } from "../../engine/learningProgress";
import { readLearningProgress } from "../../engine/learningProgressReader";
import { useAppStore } from "../../store/useAppStore";
import { ExamEarlyStartView } from "./components/ExamEarlyStartView";
import { checkExamAccess, parseStrictExamKey, type ParsedExamKey } from "./examAccessGuard";
import ExamScreen from "./ExamScreen";
import {
  buildEarlyStartOutcomesNl,
  buildRepeatStartOutcomesNl,
  describeExamParts,
  type ExamPartNl,
  NEW_START_INTRO_NL,
  EARLY_START_INTRO_NL,
  REPEAT_START_INTRO_NL,
  resolveExamEntryState,
} from "./model/examEntryModel";
import { tryRestoreExamSession } from "./model/examSessionRestore";

interface StartScreen {
  title: string;
  intro: string;
  outcomes: readonly string[];
  startLabel: string;
  parts?: readonly ExamPartNl[];
  partsNoteNl?: string;
}

interface ExamEntry {
  /** Null when the exam screen comes first. */
  start: StartScreen | null;
  /** Only read when it can decide something; the exam screen then reuses it. */
  progress?: LearningProgressSnapshot;
  /** The exam that the start screen describes. Nothing of it is stored before the start. */
  prepared?: GeneratedExam;
}

function buildExamTitleNl({ examType, targetId }: ParsedExamKey): string {
  if (examType === "phase") {
    const phase = findLearningPhase(Number(targetId));
    return phase ? `Fasetoets ${phase.displayNumber}: ${phase.title}` : "Fasetoets";
  }
  const lesson = lessonRepository.getById(targetId);
  return lesson ? `Hoofdstuktoets: ${getShortLessonTitle(lesson.titleNl)}` : "Hoofdstuktoets";
}

/** On the path with mixed exams every new exam is made first, so its start screen is exact. */
function readMixedEntry(
  examKey: string,
  parsed: ParsedExamKey,
  result: ReturnType<typeof examRepository.getResult>
): ExamEntry {
  const progress = readLearningProgress();
  if (!checkExamAccess(parsed, progress).allowed) return { start: null, progress };
  const isChapter = parsed.examType === "chapter";
  const attempts = result?.attempts ?? 0;
  const prepared = isChapter
    ? generateChapterExam(parsed.targetId, attempts)
    : generatePhaseExam(Number(parsed.targetId), attempts);
  if (!prepared?.questions.length) return { start: null, progress };

  const { examLevel } = useAppStore.getState();
  const { phases } = progress;
  const phase = phases.find((p) => p.phaseExamKey === examKey) ?? null;
  const size = {
    questionCount: prepared.questions.length,
    timeLimitSec: prepared.timeLimitSec,
  };
  const { parts, noteNl } = describeExamParts(prepared.questions);
  const text = result?.passed
    ? {
        intro: REPEAT_START_INTRO_NL,
        outcomes: buildRepeatStartOutcomesNl(parsed.examType, examLevel, result),
      }
    : phase?.isPhaseExamEarly
      ? {
          intro: EARLY_START_INTRO_NL,
          outcomes: buildEarlyStartOutcomesNl(
            phase,
            phase === phases[phases.length - 1],
            examLevel,
            size
          ),
        }
      : {
          intro: NEW_START_INTRO_NL,
          outcomes: [formatExamEffortNl(examLevel, size.questionCount, size.timeLimitSec)],
        };
  return {
    start: {
      title: buildExamTitleNl(parsed),
      ...text,
      startLabel: isChapter ? "Start hoofdstuktoets" : "Start fasetoets",
      parts,
      partsNoteNl: noteNl,
    },
    progress,
    prepared,
  };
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
  if (getLearningPath().scriptTrack === "beside") {
    return status.hasRestorableSession || status.needsRemediation
      ? { start: null }
      : readMixedEntry(examKey, parsed, result);
  }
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

  const { start, progress, prepared } = useMemo(() => readEntry(examKey), [examKey]);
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

  if (!start || confirmedExamKey === examKey) {
    return <ExamScreen entryProgress={progress} prepared={prepared} />;
  }

  return (
    <ExamEarlyStartView
      {...start}
      onStart={() => decideOnce(() => setConfirmedExamKey(examKey))}
      onBack={() => decideOnce(() => navigateBackOrReplace(router, "/(tabs)/learn"))}
    />
  );
}
