import type { Href } from "expo-router";
import type { CourseStep } from "../../../engine/courseStepRoute";

export type LessonSessionMode = "normal" | "refresh" | "remediation" | "speaking" | "write";

export type LessonCompletionActionKind =
  | "next_round"
  | "learn_letters"
  | "start_exam"
  | "resume_exam"
  | "view_expired_exam"
  | "start_remediation"
  | "return_to_exam"
  | "repeat_refresh"
  | "repeat_write"
  | "go_to_learn_path"
  | "go_back";

export type LessonCompletionSecondaryKind =
  "go_to_learn_path" | "go_back" | "start_refresh" | "next_round" | "start_exam";

export type LessonCompletionTone = "primary" | "olive" | "saffron";

export interface LessonCompletionSnapshot {
  lessonId: string;
  lessonTitleNl: string;
  roundNumber: number;
  totalRounds: number;
  totalWords: number;
  learnedWords: number;
  examPassed: boolean;
  needsRemediation: boolean;
  hasAttemptedExam?: boolean;
  isLocked: boolean;
  lockMessageNl: string | null;
  /** Short title of a skipped chapter to recommend, named on this summary only. */
  recommendedTitleNl?: string;
  activeExamSession: {
    examKey: string;
    remainingSec: number;
  } | null;
  /** The letter round whose turn it is, on a path with the script beside the words. */
  letterStep?: CourseStep;
}

export interface LessonCompletionParams {
  mode: LessonSessionMode;
  snapshot: LessonCompletionSnapshot | null;
  fallbackTitleNl?: string;
  examKey?: string;
  isPureRefresherRound?: boolean;
  isEntryShortcut?: boolean;
  /** A catch-up round in which every word was saved for later. */
  isNothingSpoken?: boolean;
}

export interface LessonRouteParams {
  mode?: "refresh" | "remediation" | "write" | "speaking";
  examKey?: string;
}

export interface LessonCompletionResolution {
  titleNl: string;
  subtitleNl: string;
  showStats: boolean;
  primaryAction: {
    kind: LessonCompletionActionKind;
    labelNl: string;
    targetRoute?: Href;
    tone: LessonCompletionTone;
  };
  secondaryAction: {
    kind: LessonCompletionSecondaryKind;
    labelNl: string;
    targetRoute?: Href;
  } | null;
  /** A third, quiet button back to the path, for when both others go on. */
  offersPathExit?: boolean;
}

const LEARN_PATH_ROUTE: Href = "/(tabs)/learn";

export function resolveLessonSessionMode(
  mode: string | undefined,
  examKey: string | undefined
): LessonSessionMode {
  if (mode === "speaking") return "speaking";
  if (mode === "remediation" && Boolean(examKey)) return "remediation";
  if (mode === "write") return "write";
  if (mode === "refresh") return "refresh";
  return "normal";
}

/** Not beside a main action that already asks to practise mistakes or to finish an exam. */
export function offersMissedWordsPractice(
  mode: LessonSessionMode,
  primaryKind: LessonCompletionActionKind
): boolean {
  if (mode !== "normal" && mode !== "refresh") return false;
  return !["learn_letters", "start_remediation", "resume_exam", "view_expired_exam"].includes(
    primaryKind
  );
}

export function buildLessonExamRoute(examKey: string): Href {
  return { pathname: "/exam/[key]", params: { key: examKey } };
}

export function buildLessonRemediationRoute(lessonId: string, examKey: string): Href {
  return {
    pathname: "/lesson/[id]",
    params: { id: lessonId, mode: "remediation", examKey },
  };
}

export function buildLessonRefreshRoute(lessonId: string): Href {
  return {
    pathname: "/lesson/[id]",
    params: { id: lessonId, mode: "refresh" },
  };
}

function buildLearnPathExit(
  titleNl: string,
  subtitleNl: string,
  showStats: boolean,
  tone: LessonCompletionTone = "primary"
): LessonCompletionResolution {
  return {
    titleNl,
    subtitleNl,
    showStats,
    primaryAction: {
      kind: "go_to_learn_path",
      labelNl: "Terug naar leerpad",
      targetRoute: LEARN_PATH_ROUTE,
      tone,
    },
    secondaryAction: null,
  };
}

/** Puts the due letters first and keeps the original step as the second choice. */
function putLettersFirst(
  resolution: LessonCompletionResolution,
  letterStep: CourseStep
): LessonCompletionResolution {
  const { kind, labelNl, targetRoute } = resolution.primaryAction;
  if (kind !== "next_round" && kind !== "start_exam") return resolution;
  return {
    ...resolution,
    primaryAction: {
      kind: "learn_letters",
      labelNl: letterStep.labelNl,
      targetRoute: letterStep.href,
      tone: "primary",
    },
    secondaryAction: {
      kind,
      labelNl: kind === "next_round" ? "Nog een ronde woorden" : labelNl,
      targetRoute,
    },
    offersPathExit: true,
  };
}

export function resolveLessonCompletionState(
  params: LessonCompletionParams
): LessonCompletionResolution {
  const resolution = resolveRoundCompletion(params);
  const letterStep = params.snapshot?.letterStep;
  return params.mode === "normal" && letterStep && !params.isEntryShortcut
    ? putLettersFirst(resolution, letterStep)
    : resolution;
}

/**
 * Pure state machine that decides the post-round (or entry-shortcut) summary UI and next action
 * from live chapter, exam, session, and lock state.
 */
function resolveRoundCompletion(params: LessonCompletionParams): LessonCompletionResolution {
  const {
    mode,
    snapshot,
    fallbackTitleNl = "",
    examKey,
    isPureRefresherRound = false,
    isEntryShortcut = false,
    isNothingSpoken = false,
  } = params;
  const lessonTitleNl = snapshot?.lessonTitleNl || fallbackTitleNl;
  const showStats = !isEntryShortcut;

  if (mode === "speaking") {
    return {
      titleNl: isNothingSpoken ? "Bewaard voor later" : "Uitspraak bijgewerkt!",
      subtitleNl: isNothingSpoken
        ? "Je woorden staan klaar voor een volgende keer."
        : "Je hebt je bewaarde en gepinde woorden hardop geoefend.",
      showStats,
      primaryAction: {
        kind: "go_back",
        labelNl: "Klaar",
        tone: "primary",
      },
      secondaryAction: null,
    };
  }

  if (mode === "remediation" && examKey) {
    return {
      titleNl: "Fouten geoefend!",
      subtitleNl: "Je toets is weer vrijgespeeld.",
      showStats,
      primaryAction: {
        kind: "return_to_exam",
        labelNl: "Terug naar toets",
        targetRoute: buildLessonExamRoute(examKey),
        tone: "primary",
      },
      secondaryAction: {
        kind: "go_back",
        labelNl: "Terug",
      },
    };
  }

  if (mode === "write") {
    return {
      titleNl: "Schrijftraining voltooid!",
      subtitleNl: lessonTitleNl ? `${lessonTitleNl} (Serto schrijven)` : "Serto schrijven",
      showStats,
      primaryAction: {
        kind: "repeat_write",
        labelNl: "Nog een keer schrijven",
        tone: "primary",
      },
      secondaryAction: {
        kind: "go_back",
        labelNl: "Terug",
      },
    };
  }

  if (mode === "refresh") {
    return {
      titleNl: "Opfrisronde voltooid!",
      subtitleNl: lessonTitleNl ? `${lessonTitleNl} (snel opfrissen)` : "Snel opfrissen",
      showStats,
      primaryAction: {
        kind: "repeat_refresh",
        labelNl: "Nog een keer opfrissen",
        tone: "primary",
      },
      secondaryAction: {
        kind: "go_back",
        labelNl: "Terug",
      },
    };
  }

  // Normal lesson mode: rely strictly on live chapter snapshot to prevent refresher loops.
  if (!snapshot || snapshot.totalWords <= 0) {
    return buildLearnPathExit(
      "Ronde voltooid!",
      lessonTitleNl || "Ga verder op het leerpad.",
      showStats
    );
  }

  const chapterExamKey = snapshot.activeExamSession?.examKey ?? `chapter_${snapshot.lessonId}`;
  const optionalRefreshSecondary: LessonCompletionResolution["secondaryAction"] = isEntryShortcut
    ? {
        kind: "start_refresh",
        labelNl: "Snel opfrissen",
        targetRoute: buildLessonRefreshRoute(snapshot.lessonId),
      }
    : {
        kind: "go_to_learn_path",
        labelNl: "Terug naar leerpad",
        targetRoute: LEARN_PATH_ROUTE,
      };

  // Match useExamController / resolveLearningProgress precedence: active session wins first.
  if (snapshot.activeExamSession) {
    const isExpired = snapshot.activeExamSession.remainingSec <= 0;
    return {
      titleNl: isEntryShortcut ? "Toets staat open" : "Ronde voltooid!",
      subtitleNl: isExpired
        ? `De tijd voor de hoofdstuktoets van ${lessonTitleNl} is verlopen.`
        : `Je hebt nog een lopende hoofdstuktoets voor ${lessonTitleNl}.`,
      showStats,
      primaryAction: {
        kind: isExpired ? "view_expired_exam" : "resume_exam",
        labelNl: isExpired ? "Bekijk toetsuitslag" : "Hervat hoofdstuktoets",
        targetRoute: buildLessonExamRoute(chapterExamKey),
        tone: isExpired ? "primary" : "saffron",
      },
      secondaryAction: {
        kind: "go_to_learn_path",
        labelNl: "Terug naar leerpad",
        targetRoute: LEARN_PATH_ROUTE,
      },
    };
  }

  // Legacy-safe precedence matching learningProgress.ts: examPassed wins over needsRemediation.
  if (snapshot.examPassed) {
    if (isEntryShortcut) {
      return {
        titleNl: "Hoofdstuk al behaald",
        subtitleNl: `Je hebt de hoofdstuktoets voor ${lessonTitleNl} al gehaald.`,
        showStats,
        primaryAction: {
          kind: "go_to_learn_path",
          labelNl: "Terug naar leerpad",
          targetRoute: LEARN_PATH_ROUTE,
          tone: "olive",
        },
        secondaryAction: optionalRefreshSecondary,
      };
    }
    return buildLearnPathExit(
      "Hoofdstuk al behaald!",
      `Je hebt de hoofdstuktoets voor ${lessonTitleNl} al gehaald.`,
      showStats,
      "olive"
    );
  }

  if (
    !snapshot.needsRemediation &&
    !snapshot.hasAttemptedExam &&
    snapshot.learnedWords < snapshot.totalWords
  ) {
    return {
      titleNl: isPureRefresherRound ? "Opfrisronde voltooid!" : "Ronde voltooid!",
      subtitleNl: isPureRefresherRound
        ? `${lessonTitleNl} (opfrissen)`
        : `${lessonTitleNl} (ronde ${snapshot.roundNumber} van ${snapshot.totalRounds})`,
      showStats,
      primaryAction: {
        kind: "next_round",
        labelNl: "Volgende ronde",
        tone: "primary",
      },
      secondaryAction: {
        kind: "go_to_learn_path",
        labelNl: "Terug naar leerpad",
        targetRoute: LEARN_PATH_ROUTE,
      },
    };
  }

  if (snapshot.isLocked) {
    const lockedSubtitle =
      snapshot.lockMessageNl ?? "Rond eerst de vorige stap af om de hoofdstuktoets vrij te spelen.";
    if (isEntryShortcut) {
      return {
        titleNl: "Alle woorden al geleerd",
        subtitleNl: lockedSubtitle,
        showStats,
        primaryAction: {
          kind: "go_to_learn_path",
          labelNl: "Terug naar leerpad",
          targetRoute: LEARN_PATH_ROUTE,
          tone: "primary",
        },
        secondaryAction: optionalRefreshSecondary,
      };
    }
    return buildLearnPathExit("Alle woorden geleerd!", lockedSubtitle, showStats, "primary");
  }

  if (snapshot.needsRemediation) {
    return {
      titleNl: isEntryShortcut ? "Eerst je fouten oefenen" : "Alle woorden geleerd!",
      subtitleNl: "Oefen eerst je fouten om de hoofdstuktoets weer vrij te spelen.",
      showStats,
      primaryAction: {
        kind: "start_remediation",
        labelNl: "Oefen mijn fouten",
        targetRoute: buildLessonRemediationRoute(snapshot.lessonId, chapterExamKey),
        tone: "primary",
      },
      secondaryAction: optionalRefreshSecondary,
    };
  }

  return {
    titleNl: isEntryShortcut ? "Alle woorden al geleerd" : "Alle woorden geleerd!",
    subtitleNl: `Je bent klaar voor de hoofdstuktoets van ${lessonTitleNl}.`,
    showStats,
    primaryAction: {
      kind: "start_exam",
      labelNl: "Start hoofdstuktoets",
      targetRoute: buildLessonExamRoute(chapterExamKey),
      tone: "olive",
    },
    secondaryAction: optionalRefreshSecondary,
  };
}
