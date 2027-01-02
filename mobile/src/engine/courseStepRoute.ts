import type { Href } from "expo-router";
import { describeRound } from "../features/alphabet/engine/scriptRoundTexts";
import type { ScriptRoundDefinition } from "../features/alphabet/engine/scriptRounds";
import { SCRIPT_PHASE_EXAM_KEY } from "./learningPathMeta";
import type { LearningNextAction } from "./learningProgressModel";

const CONTINUE_NL = "Verder leren";
const PRACTISE_MISTAKES_NL = "Oefen je fouten";

/** A button to the next step, for a screen that ends a round. */
export interface CourseStep {
  labelNl: string;
  href: Href;
}

/** Without a round the whole script lesson opens. */
export function buildScriptLessonHref(lessonId: string, round?: ScriptRoundDefinition): Href {
  return {
    pathname: "/alphabet/lesson/[id]",
    params: { id: lessonId, ...(round && { round: String(round.number) }) },
  };
}

function buildExamHref(examKey: string): Href {
  return examKey === SCRIPT_PHASE_EXAM_KEY
    ? "/alphabet/exam"
    : { pathname: "/exam/[key]", params: { key: examKey } };
}

function buildRemediationHref(lessonId: string, examKey: string): Href {
  return { pathname: "/lesson/[id]", params: { id: lessonId, mode: "remediation", examKey } };
}

export function describeCourseStep(action: LearningNextAction): CourseStep {
  switch (action.kind) {
    case "lesson":
      return {
        labelNl: "Verder met woorden",
        href: { pathname: "/lesson/[id]", params: { id: action.lesson.id } },
      };
    case "chapter_exam":
      return { labelNl: "Naar hoofdstuktoets", href: buildExamHref(action.examKey) };
    case "remediate_exam":
      return {
        labelNl: PRACTISE_MISTAKES_NL,
        href: buildRemediationHref(action.lesson.id, action.examKey),
      };
    case "phase_exam":
      return action.needsRemediation
        ? {
            labelNl: PRACTISE_MISTAKES_NL,
            href: buildRemediationHref(action.remediationTargetLessonId, action.examKey),
          }
        : { labelNl: "Naar de fasetoets", href: buildExamHref(action.examKey) };
    case "script_phase_exam":
      return { labelNl: "Naar de schrifttoets", href: "/alphabet/exam" };
    case "script_lesson":
      return {
        labelNl: action.round ? describeRound(action.round).taskNl : CONTINUE_NL,
        href: buildScriptLessonHref(action.lesson.id, action.round),
      };
    case "resume_exam":
    case "expired_exam":
      return { labelNl: CONTINUE_NL, href: buildExamHref(action.session.examKey) };
    case "completed":
      return { labelNl: CONTINUE_NL, href: "/(tabs)/learn" };
  }
}
