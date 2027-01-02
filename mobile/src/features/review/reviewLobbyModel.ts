import { joinNl } from "./model/reviewDueModel";

export interface ReviewLobbySignals {
  dueCount: number;
  learnedCount: number;
  isScriptPhasePending: boolean;
  scriptDueCount?: number;
  scriptLearnedCount?: number;
  paradigmDueCount?: number;
  paradigmLearnedCount?: number;
}

export interface ReviewEmptyCopy {
  title: string;
  body: string;
  unlockHint: string;
  ctaLabel: string;
}

export interface ReviewLobbyViewModel {
  isEmptyState: boolean;
  isCaughtUp: boolean;
  showSoundToggle: boolean;
  headerSubtitle: string;
  emptyCopy: ReviewEmptyCopy;
  caughtUpBody: string;
}

/** Names everything that is fresh in memory; kinds without learned items stay out. */
function formatCaughtUpBodyNl(words: number, script: number, paradigms: number): string {
  const kinds = [
    { count: words, adjective: "geleerde", one: "woord", many: "woorden" },
    { count: script, adjective: "geoefende", one: "teken", many: "tekens" },
    { count: paradigms, adjective: "geoefende", one: "rijtje", many: "rijtjes" },
  ].filter(({ count }) => count > 0);
  if (kinds.length === 1) {
    const [{ count, adjective, one, many }] = kinds;
    return count === 1
      ? `Je ${adjective} ${one} zit fris in je geheugen.`
      : `Al je ${count} ${adjective} ${many} zitten fris in je geheugen.`;
  }
  const parts = kinds.map(({ count, one, many }) => {
    if (one === "woord") return count === 1 ? "1 geleerd woord" : `${count} geleerde woorden`;
    return `${count} ${count === 1 ? one : many}`;
  });
  return `${joinNl(parts)} zitten fris in je geheugen.`;
}

/**
 * Resolves visibility flags and learner-facing Dutch copy for the Practice (Oefenen)
 * lobby screen based on SRS mastery counts and script-phase status.
 */
export function buildReviewLobbyViewModel(signals: ReviewLobbySignals): ReviewLobbyViewModel {
  const scriptDueCount = signals.scriptDueCount ?? 0;
  const scriptLearnedCount = signals.scriptLearnedCount ?? 0;
  const paradigmDueCount = signals.paradigmDueCount ?? 0;
  const paradigmLearnedCount = signals.paradigmLearnedCount ?? 0;
  const isEmptyState =
    signals.dueCount === 0 &&
    signals.learnedCount === 0 &&
    scriptDueCount === 0 &&
    scriptLearnedCount === 0 &&
    paradigmDueCount === 0 &&
    paradigmLearnedCount === 0;

  const unlockHint = signals.isScriptPhasePending
    ? "Start op het Leerpad: zodra je je eerste woordles afrondt, staan je woorden hier klaar."
    : "Rond je eerste korte woordles af (ca. 2 min) om je eerste herhaalronde vrij te spelen.";

  return {
    isEmptyState,
    isCaughtUp:
      !isEmptyState &&
      signals.dueCount === 0 &&
      scriptDueCount === 0 &&
      paradigmDueCount === 0,
    showSoundToggle:
      signals.learnedCount > 0 ||
      scriptDueCount > 0 ||
      scriptLearnedCount > 0 ||
      paradigmDueCount > 0 ||
      paradigmLearnedCount > 0,
    caughtUpBody: formatCaughtUpBodyNl(
      signals.learnedCount,
      scriptLearnedCount,
      paradigmLearnedCount
    ),
    headerSubtitle: "Herhaal en onthoud wat je in lessen leert",
    emptyCopy: {
      title: "Jouw herhaallijst wacht op je",
      body: "Woorden die je in lessen op het Leerpad leert, verschijnen hier automatisch om op het juiste moment te herhalen.",
      unlockHint,
      ctaLabel: "Naar leerpad",
    },
  };
}
