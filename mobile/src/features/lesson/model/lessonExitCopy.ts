import type { LessonSessionMode } from "./lessonCompletionModel";

/** Texts of the dialog that asks whether to leave a round halfway. */
export function getLessonExitCopy(sessionMode: LessonSessionMode): {
  exitTitle: string;
  exitMessage: string;
} {
  const isLesson = sessionMode === "normal" || sessionMode === "refresh";
  const exitTitle = isLesson ? "Les stoppen?" : "Oefening stoppen?";
  if (sessionMode === "remediation") {
    return {
      exitTitle,
      exitMessage:
        "Als je nu stopt, blijft het fouten oefenen voor de toets openstaan en begin je de volgende keer opnieuw.",
    };
  }
  if (sessionMode === "speaking") {
    return {
      exitTitle,
      exitMessage:
        "Je ingesproken woorden blijven bewaard. Je kunt de rest later verder oefenen.",
    };
  }
  return {
    exitTitle,
    exitMessage:
      "Als je nu stopt, begin je de volgende keer weer bij het begin van deze ronde. Je beantwoorde vragen blijven wel bewaard voor je voortgang.",
  };
}
