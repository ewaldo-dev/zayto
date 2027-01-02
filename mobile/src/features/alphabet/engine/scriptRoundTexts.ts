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

export interface RoundTextsNl {
  titleNl: string;
  taskNl: string;
  /** The button under the signs themselves. */
  startNl: string;
  /** The line on the learning path, such as "Letters: 3 nieuw". */
  pathNl: string;
  /** Without "new", for a round that is done. */
  repeatNl: string;
}

/** What a letter round is called on Start, on the path, and on buttons. */
export function describeRound(round: ScriptRoundDefinition): RoundTextsNl {
  const kind = getSignKind(round);
  if (kind === "joining") {
    const titleNl = "Letters verbinden";
    const taskNl = "Leer letters verbinden";
    return { titleNl, taskNl, startNl: taskNl, pathNl: titleNl, repeatNl: titleNl };
  }
  const count = countSigns([round]);
  const nounNl = { letters: "letters", extras: "tekens", vowels: "klinkers" }[kind];
  const titleNl = `${count} ${kind === "extras" ? "extra" : "nieuwe"} ${nounNl}`;
  const headNl = { letters: "Letters", extras: "Extra tekens", vowels: "Klinkers" }[kind];
  return {
    titleNl,
    taskNl: `Leer ${titleNl}`,
    startNl: `Leer deze ${nounNl}`,
    pathNl: `${headNl}: ${count} nieuw`,
    repeatNl: `${count} ${kind === "extras" ? "extra " : ""}${nounNl}`,
  };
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
