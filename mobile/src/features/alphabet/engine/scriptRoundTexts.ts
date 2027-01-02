import type { ScriptPhaseSummary } from "./scriptCurriculum";
import { SCRIPT_ROUNDS, type ScriptRoundDefinition } from "./scriptRounds";

type SignKind = "letters" | "joining" | "extras" | "vowels";

function getSignKind({ lessonId }: ScriptRoundDefinition): SignKind {
  if (lessonId === "script_04_joining_forms") return "joining";
  if (lessonId === "script_04_forms_begadkefat") return "extras";
  return lessonId === "script_05_vowels_zowe" ? "vowels" : "letters";
}

const countSigns = (rounds: readonly ScriptRoundDefinition[]) =>
  rounds.reduce((sum, { orders, vowelIds }) => sum + orders.length + vowelIds.length, 0);

/** What a letter round is called on Start, on the path, and on buttons. */
export function describeRound(round: ScriptRoundDefinition): { titleNl: string; taskNl: string } {
  const kind = getSignKind(round);
  if (kind === "joining") {
    return { titleNl: "Letters verbinden", taskNl: "Leer letters verbinden" };
  }
  const nounNl =
    kind === "extras" ? "extra tekens" : kind === "vowels" ? "nieuwe klinkers" : "nieuwe letters";
  const titleNl = `${countSigns([round])} ${nounNl}`;
  return { titleNl, taskNl: `Leer ${titleNl}` };
}

export interface KnownSignsNl {
  titleNl: string;
  /** Null when there is nothing left to count. */
  remainingNl: string | null;
}

/** Counts letters, extra signs, and vowels on their own, so every round moves its counter. */
export function describeKnownSigns(
  round: ScriptRoundDefinition,
  scriptPhase: Pick<ScriptPhaseSummary, "lessons" | "isPhaseFullyPassed">
): KnownSignsNl {
  const kind = getSignKind(round);
  if (kind === "joining") {
    return { titleNl: "Je kunt deze letters verbinden", remainingNl: null };
  }
  const passedByLesson = new Map(
    scriptPhase.lessons.map((item) => [item.lesson.id, item.passedRoundNumbers])
  );
  const sameKind = SCRIPT_ROUNDS.filter((other) => getSignKind(other) === kind);
  const total = countSigns(sameKind);
  const known = countSigns(
    sameKind.filter(
      ({ lessonId, number }) =>
        scriptPhase.isPhaseFullyPassed || passedByLesson.get(lessonId)?.includes(number)
    )
  );
  const nounNl = { letters: "letters", extras: "extra tekens", vowels: "klinkers" }[kind];
  if (known >= total) {
    return { titleNl: `Je kent nu alle ${total} ${nounNl}`, remainingNl: null };
  }
  const left = total - known;
  return kind === "extras"
    ? {
        titleNl: `Je kent ${known} van de ${total} ${nounNl}`,
        remainingNl: `Nog ${left} tekens te gaan`,
      }
    : { titleNl: `Je kent nu ${known} ${nounNl}`, remainingNl: `Nog ${left} ${nounNl} te gaan` };
}
