import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import {
  cleanSertoDisplay,
  formatContextualSertoTile,
  splitSertoGraphemes,
} from "../../../engine/suraytLinguistics";
import {
  COPULA_PREFIXES,
  INTRO_BY_PATTERN,
  M_PREFIX_PATTERNS,
  PERSON_LABELS_NL,
  PERSONS_BY_PATTERN,
  SERTO_ENDING_LENGTH,
} from "./paradigmGrammarBeatData";
import {
  resolveParadigmPatternKey,
  splitStemAndEnding,
  type ParadigmPatternKey,
} from "./paradigmGrammarCards";
import {
  alignLatinLetters,
  alignSertoLetters,
  splitLatinLetters,
  type LetterAlignmentOp,
} from "./paradigmLetterAlignment";
import { cleanParadigmTranslationNl } from "./paradigmModel";

export type GrammarLetterRole = "base" | "changed" | "ending";

export interface GrammarLetter {
  /** Stays equal across beats while it is the same letter, so the UI can move it. */
  key: string;
  /** Serto letters carry their joined shape (ZWJ). */
  text: string;
  role: GrammarLetterRole;
}

export interface GrammarBeat {
  key: string;
  labelNl: string;
  captionNl: string;
  translationNl: string | null;
  latinWord: string;
  sertoWord: string;
  latin: GrammarLetter[];
  serto: GrammarLetter[];
}

export interface GrammarBeatPlan {
  introNl: string;
  beats: GrammarBeat[];
}

interface BeatForm {
  key: string;
  labelNl: string;
  translationNl: string | null;
  latinStem: string[];
  latinEnding: string[];
  sertoStem: string[];
  sertoEnding: string[];
}

/** Above this many letter changes the form is shown as a new word instead of a small edit. */
const MAX_LETTER_CHANGES = 3;

function splitForm(
  form: ParadigmFormEntry,
  patternKey: ParadigmPatternKey,
  labelNl: string
): BeatForm {
  const latin = splitLatinLetters(form.suraytLat);
  const serto = splitSertoGraphemes(form.suraytSerto);
  const prefix = COPULA_PREFIXES[form.paradigmId];

  let latinCut = latin.length;
  let sertoCut = serto.length;
  if (patternKey === "fixed_copula") {
    latinCut = prefix && form.suraytLat.startsWith(prefix.latin) ? prefix.latin.length : 0;
    sertoCut = latinCut > 0 ? prefix.sertoLetters : 0;
  } else {
    const { ending } = splitStemAndEnding(form, patternKey);
    latinCut = latin.length - splitLatinLetters(ending).length;
    sertoCut = Math.max(0, serto.length - (SERTO_ENDING_LENGTH[ending] ?? 0));
  }

  return {
    key: form.person,
    labelNl,
    translationNl: cleanParadigmTranslationNl(form.translationNl),
    latinStem: latin.slice(0, latinCut),
    latinEnding: latin.slice(latinCut),
    sertoStem: serto.slice(0, sertoCut),
    sertoEnding: serto.slice(sertoCut),
  };
}

function countChanges(ops: readonly LetterAlignmentOp[]): number {
  return ops.filter((op) => op.type !== "keep").length;
}

/** Letters added right before the ending read as part of it (`-lle`), not as a stem change. */
function splitTrailingAdds(ops: readonly LetterAlignmentOp[]): {
  inner: LetterAlignmentOp[];
  trailing: string[];
} {
  const inner = [...ops];
  const trailing: string[] = [];
  for (let last = inner[inner.length - 1]; last?.type === "add"; last = inner[inner.length - 1]) {
    trailing.unshift(last.to);
    inner.pop();
  }
  return { inner, trailing };
}

function describeInnerChanges(ops: readonly LetterAlignmentOp[]): string | null {
  const changes = ops.flatMap((op) => (op.type === "change" ? [op] : []));
  const added = ops.flatMap((op) => (op.type === "add" ? [op.to] : []));
  const removed = ops.flatMap((op) => (op.type === "remove" ? [op.from] : []));
  if (changes.length + added.length + removed.length === 0) return null;

  if (changes.length === 0 && added.length === 1 && added[0] === removed[0]) {
    return `De ${added[0]} verschuift.`;
  }

  const newLetters = new Set(changes.map((op) => op.to));
  const parts = [
    ...changes.map((op) => `de ${op.from} wordt ${op.to}`),
    ...removed.map((letter) => `de ${newLetters.has(letter) ? "andere " : ""}${letter} valt weg`),
    ...added.map((letter) => `er komt ${letter} bij`),
  ];
  if (parts.length > 2) return "Van binnen verandert het woord ook.";
  const sentence = parts.join(", ");
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}

function describeTransition(previous: BeatForm, next: BeatForm, ops: LetterAlignmentOp[]): string {
  const { inner, trailing } = splitTrailingAdds(ops);
  const previousLetter = next.latinStem[next.latinStem.length - trailing.length - 1];
  const doubled = trailing.length === 1 && trailing[0] === previousLetter;
  const ending = [...(doubled ? [] : trailing), ...next.latinEnding].join("");
  const endingChanged = ending !== previous.latinEnding.join("");

  const sentences = [
    describeInnerChanges(inner),
    doubled ? `De ${trailing[0]} wordt dubbel.` : null,
    ending.length > 0 && endingChanged
      ? `${previous.latinEnding.length > 0 ? "Het einde wordt" : "Erbij:"} -${ending}.`
      : null,
  ].filter(Boolean);
  return sentences.length > 0 ? sentences.join(" ") : "Deze vorm blijft hetzelfde.";
}

/** Gives each letter of `next` the key of the letter it grew out of, or a fresh one. */
function carryLetters(
  previous: readonly GrammarLetter[],
  previousStemLength: number,
  stemOps: readonly LetterAlignmentOp[],
  ending: readonly string[],
  beatIndex: number
): GrammarLetter[] {
  const letters: GrammarLetter[] = [];
  let fromIndex = 0;
  for (const op of stemOps) {
    if (op.type === "remove") {
      fromIndex += 1;
      continue;
    }
    const key = op.type === "add" ? `${beatIndex}_${letters.length}` : previous[fromIndex].key;
    if (op.type !== "add") fromIndex += 1;
    letters.push({ key, text: op.to, role: op.type === "keep" ? "base" : "changed" });
  }

  const previousEnding = previous.slice(previousStemLength);
  let stillShared = true;
  ending.forEach((text, idx) => {
    const old = previousEnding[idx];
    stillShared = stillShared && old !== undefined && old.text.codePointAt(0) === text.codePointAt(0);
    letters.push({
      key: stillShared ? old.key : `${beatIndex}_${letters.length}`,
      text,
      role: "ending",
    });
  });
  return letters;
}

function freshLetters(
  stem: readonly string[],
  ending: readonly string[],
  beatIndex: number,
  highlightedStemLetters: number
): GrammarLetter[] {
  return [...stem, ...ending].map((text, idx) => ({
    key: `${beatIndex}_${idx}`,
    text,
    role: idx >= stem.length ? "ending" : idx < highlightedStemLetters ? "changed" : "base",
  }));
}

function resolveBeatForms(entry: ParadigmEntry, patternKey: ParadigmPatternKey): BeatForm[] {
  const byPerson = new Map(entry.forms.map((form) => [form.person, form]));
  const forms = PERSONS_BY_PATTERN[patternKey].flatMap((person) => {
    const form =
      byPerson.get(person) ?? (person === "2sg_m" ? byPerson.get("2sg") : undefined);
    if (!form) return [];
    const labelNl =
      patternKey === "person" && person === "m"
        ? "man"
        : patternKey === "person" && person === "f"
          ? "vrouw"
          : patternKey === "adjective" || patternKey === "color"
            ? person === "pl"
              ? "meervoud"
              : PERSON_LABELS_NL[person]
            : PERSON_LABELS_NL[form.person];
    return [splitForm(form, patternKey, labelNl)];
  });

  if (patternKey === "verb_past_l_suffix" && forms.length > 0) {
    const first = forms[0];
    return [
      {
        key: "base",
        labelNl: "begin",
        translationNl: null,
        latinStem: first.latinStem,
        latinEnding: [],
        sertoStem: first.sertoStem,
        sertoEnding: [],
      },
      ...forms,
    ];
  }
  return forms;
}

/** "komo, kome": the plural is the masculine form with another ending, whatever came between. */
function describePlural(
  patternKey: ParadigmPatternKey,
  masculine: BeatForm,
  plural: BeatForm
): string | null {
  if (masculine.key !== "m" || plural.key !== "pl") return null;
  if (masculine.latinStem.join("") !== plural.latinStem.join("")) return null;
  const masculineNl = patternKey === "person" ? "bij een man" : "mannelijk";
  return `Net als ${masculineNl}, maar met -${plural.latinEnding.join("")} aan het einde.`;
}

function describeFirstBeat(
  entry: ParadigmEntry,
  patternKey: ParadigmPatternKey,
  first: BeatForm
): string {
  const prefix = COPULA_PREFIXES[entry.paradigm.id];
  if (prefix) return prefix.captionNl;
  if (first.key === "base") return "Dit is het vaste deel.";
  if (M_PREFIX_PATTERNS.has(patternKey)) {
    return `Begin bij ${first.labelNl}. Dit woord start met m-.`;
  }
  if (first.key === "m" || first.key === "sg") {
    return first.latinEnding.length > 0
      ? `Het einde is hier -${first.latinEnding.join("")}.`
      : "Zo begint het woord.";
  }
  return first.latinEnding.length > 0 && patternKey !== "fixed_copula"
    ? `Begin bij ${first.labelNl}. Het einde is -${first.latinEnding.join("")}.`
    : `Begin bij ${first.labelNl}.`;
}

/**
 * Turns a paradigm into 2-4 animated steps. Captions only describe the visible difference
 * between two stored forms, so they cannot claim a rule the forms do not show.
 */
export function buildParadigmGrammarBeats(entry: ParadigmEntry): GrammarBeatPlan {
  const patternKey = resolveParadigmPatternKey(entry);
  const forms = resolveBeatForms(entry, patternKey);
  const beats: GrammarBeat[] = [];
  let latin: GrammarLetter[] = [];
  let serto: GrammarLetter[] = [];

  forms.forEach((form, beatIndex) => {
    const previous = forms[beatIndex - 1];
    let captionNl: string;

    if (!previous) {
      const prefix = COPULA_PREFIXES[entry.paradigm.id];
      const hasMPrefix = M_PREFIX_PATTERNS.has(patternKey);
      latin = freshLetters(
        form.latinStem,
        form.latinEnding,
        beatIndex,
        prefix ? prefix.latin.length : hasMPrefix ? 1 : 0
      );
      serto = freshLetters(
        form.sertoStem,
        form.sertoEnding,
        beatIndex,
        prefix ? prefix.sertoLetters : hasMPrefix ? 1 : 0
      );
      captionNl = describeFirstBeat(entry, patternKey, form);
    } else {
      const latinOps = alignLatinLetters(previous.latinStem, form.latinStem);
      const maxChanges = patternKey === "fixed_pronouns" ? 1 : MAX_LETTER_CHANGES;
      if (countChanges(latinOps) > maxChanges) {
        latin = freshLetters(form.latinStem, form.latinEnding, beatIndex, 0);
        serto = freshLetters(form.sertoStem, form.sertoEnding, beatIndex, 0);
        captionNl = "Deze vorm leer je apart.";
      } else {
        const sertoOps = alignSertoLetters(previous.sertoStem, form.sertoStem);
        latin = carryLetters(
          latin,
          previous.latinStem.length,
          latinOps,
          form.latinEnding,
          beatIndex
        );
        serto = carryLetters(
          serto,
          previous.sertoStem.length,
          sertoOps,
          form.sertoEnding,
          beatIndex
        );
        captionNl = describeTransition(previous, form, latinOps);
      }
      captionNl = describePlural(patternKey, forms[0], form) ?? captionNl;
    }

    const graphemes = [...form.sertoStem, ...form.sertoEnding];
    beats.push({
      key: form.key,
      labelNl: form.labelNl,
      captionNl,
      translationNl: form.translationNl,
      latinWord: [...form.latinStem, ...form.latinEnding].join(""),
      sertoWord: cleanSertoDisplay(graphemes.join("")),
      latin,
      serto: serto.map((letter, idx) => ({
        ...letter,
        text: formatContextualSertoTile(graphemes, idx),
      })),
    });
  });

  return { introNl: INTRO_BY_PATTERN[patternKey], beats };
}

const PERSON_WORDS_NL =
  /\b(ik|jij|hij|zij|ze|wij|jullie|mij|mijn|jou|jouw|hem|zijn|haar|ons|onze|hen|hun)\b/i;

/** Splits a translation around its person word, so it can share the color of the ending. */
export function splitPersonWordNl(translationNl: string): [string, string, string] {
  const match = PERSON_WORDS_NL.exec(translationNl);
  if (!match) return [translationNl, "", ""];
  const end = match.index + match[0].length;
  return [translationNl.slice(0, match.index), match[0], translationNl.slice(end)];
}
