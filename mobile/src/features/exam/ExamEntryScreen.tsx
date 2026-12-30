import React, { useCallback, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { examRepository } from "../../core/db/repositories";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { evaluateExam } from "../../engine/examEngine";
import { getDisplayPhaseNumber } from "../../engine/learningPathMeta";
import { readLearningProgress } from "../../engine/learningProgressReader";
import { ExamEarlyStartView } from "./components/ExamEarlyStartView";
import ExamScreen from "./ExamScreen";
import {
  buildEarlyStartOutcomesNl,
  EARLY_START_INTRO_NL,
  resolveExamEntryState,
} from "./model/examEntryModel";
import { tryRestoreExamSession } from "./model/examSessionRestore";

interface EarlyStart {
  title: string;
  outcomes: [string, string, string];
}

function readEarlyStart(examKey: string): EarlyStart | null {
  const { phases } = readLearningProgress();
  const phase = phases.find((p) => p.phaseExamKey === examKey) ?? null;
  const session = examRepository.getActiveSession(examKey);
  const state = resolveExamEntryState({
    phase,
    hasRestorableSession: session !== null && tryRestoreExamSession(session, evaluateExam) !== null,
    needsRemediation: Boolean(examRepository.getResult(examKey)?.needsRemediation),
  });
  return phase && state === "early_start"
    ? {
        title: `Fasetoets ${getDisplayPhaseNumber(phase.phase.id)}: ${phase.phase.title}`,
        outcomes: buildEarlyStartOutcomesNl(phase, phase === phases[phases.length - 1]),
      }
    : null;
}

/**
 * Entry of every Part 2 exam. Mounting `ExamScreen` starts the clock and stores a session, so an
 * early phase exam first shows its consequences and mounts the exam only after a confirmation.
 */
export default function ExamEntryScreen() {
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const examKey = typeof key === "string" ? key : "";

  const earlyStart = useMemo(() => readEarlyStart(examKey), [examKey]);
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

  if (!earlyStart || confirmedExamKey === examKey) return <ExamScreen />;

  return (
    <ExamEarlyStartView
      title={earlyStart.title}
      intro={EARLY_START_INTRO_NL}
      outcomes={earlyStart.outcomes}
      onStart={() => decideOnce(() => setConfirmedExamKey(examKey))}
      onBack={() => decideOnce(() => navigateBackOrReplace(router, "/(tabs)/learn"))}
    />
  );
}
