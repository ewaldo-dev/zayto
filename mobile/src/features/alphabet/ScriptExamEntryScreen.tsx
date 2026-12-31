import React, { useRef, useState } from "react";
import { useRouter } from "expo-router";
import { examRepository } from "../../core/db/repositories";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { readScriptPhaseSummary } from "../../engine/learningProgressReader";
import { ExamEarlyStartView } from "../exam/components/ExamEarlyStartView";
import { EARLY_START_INTRO_NL } from "../exam/model/examEntryModel";
import { tryRestoreExamSession } from "../exam/model/examSessionRestore";
import {
  evaluateScriptExam,
  SCRIPT_PHASE_EXAM_KEY,
  SCRIPT_PHASE_EXAM_TITLE_NL,
  type ScriptExamAnswer,
  type ScriptExamEvaluation,
  type ScriptExamQuestion,
} from "./engine/scriptExamEngine";
import {
  buildScriptEarlyOutcomesNl,
  buildScriptRepeatCopyNl,
  resolveScriptExamEntry,
} from "./model/scriptExamEntryModel";
import ScriptExamScreen from "./ScriptExamScreen";

function readEntry() {
  const summary = readScriptPhaseSummary();
  const session = examRepository.getActiveSession(SCRIPT_PHASE_EXAM_KEY);
  const hasRestorableSession =
    session !== null &&
    tryRestoreExamSession<ScriptExamQuestion, ScriptExamAnswer, ScriptExamEvaluation>(
      session,
      (questions, answers) => evaluateScriptExam(questions, answers, "phase")
    ) !== null;
  return { summary, entry: resolveScriptExamEntry(summary, hasRestorableSession) };
}

/**
 * The only entry of Fasetoets 1. The choice is read once: a failed early exam ticks lessons off,
 * which must not switch the version while its result is on screen.
 */
export default function ScriptExamEntryScreen() {
  const router = useRouter();
  const [{ summary, entry }] = useState(readEntry);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const hasDecidedRef = useRef(false);

  const decideOnce = (action: () => void) => {
    if (hasDecidedRef.current) return;
    hasDecidedRef.current = true;
    action();
  };

  if (entry.screen === "exam" || isConfirmed) return <ScriptExamScreen mode={entry.mode} />;

  const copy =
    entry.screen === "repeat_start"
      ? buildScriptRepeatCopyNl(summary)
      : { introNl: EARLY_START_INTRO_NL, outcomesNl: buildScriptEarlyOutcomesNl(summary) };

  return (
    <ExamEarlyStartView
      title={SCRIPT_PHASE_EXAM_TITLE_NL}
      intro={copy.introNl}
      outcomes={copy.outcomesNl}
      onStart={() => decideOnce(() => setIsConfirmed(true))}
      onBack={() => decideOnce(() => navigateBackOrReplace(router, "/(tabs)/learn"))}
    />
  );
}
