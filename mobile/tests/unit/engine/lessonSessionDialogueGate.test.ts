import { SentenceRow } from "../../../src/db/schema";
import { selectComprehensibleDialogueWithSource } from "../../../src/engine/dialogueSelector";
import { buildLessonSteps, isDialogueLessonStep } from "../../../src/engine/lessonSession";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeSentence(
  id: string,
  suraytLat: string,
  nl: string,
  tokens: string[],
  overrides: Partial<SentenceRow> = {}
): SentenceRow {
  return {
    id,
    lessonId: "lesson_03_slomo",
    sourceSection: "1.3.1",
    suraytLat,
    suraytSerto: "ܫܠܳܡܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    translationNl: nl,
    translationEn: nl,
    translationDe: "",
    cefrLevel: "A1",
    category: "dialoog",
    audioUrl: `https://textbook.surayt.com/files/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    wordTokensJson: JSON.stringify(tokens),
    sentenceKind: "conversation",
    audioBytes: 42_000,
    ...overrides,
  };
}

const SAMPLE_DIALOGUES: SentenceRow[] = [
  makeSentence("s1", "Šlomo, ono ëšmi Afrem yo.", "Hallo, mijn naam is Afrem.", [
    "šlomo",
    "ono",
    "ëšmi",
    "afrem",
    "yo",
  ]),
  makeSentence("s2", "U Gabriyel ste ṭawwo yo.", "Met Gabriyel gaat het ook goed.", [
    "u",
    "gabriyel",
    "ste",
    "ṭawwo",
    "yo",
  ]),
  makeSentence("s3", "Mën kosaymitu harke?", "Wat doen jullie hier?", [
    "mën",
    "kosaymitu",
    "harke",
  ]),
  makeSentence("s4", "Kokurxina bi šuqo.", "We lopen rond in het winkelcentrum.", [
    "kokurxina",
    "bi",
    "šuqo",
  ]),
];

describe("Block D dialogue listening gate and 0-unknown-core selection", () => {
  it("omits dialogue_listen in Round 1 and Round 2 when learnedLessonWords < 8", () => {
    const round1Steps = buildLessonSteps(
      SAMPLE_WORDS,
      SAMPLE_WORDS,
      SAMPLE_DIALOGUES,
      { mode: "silent", states: {} },
      true,
      {
        learnedLessonWords: 0,
        totalLessonWords: 40,
        knownWordKeys: ["slomo", "ono", "esmi", "afrem", "yo"],
      }
    );
    expect(round1Steps.some((s) => s.type === "dialogue_listen")).toBe(false);

    const round2Steps = buildLessonSteps(
      SAMPLE_WORDS,
      SAMPLE_WORDS,
      SAMPLE_DIALOGUES,
      { mode: "silent", states: {} },
      true,
      {
        learnedLessonWords: 4,
        totalLessonWords: 40,
        knownWordKeys: ["slomo", "ono", "esmi", "afrem", "yo"],
      }
    );
    expect(round2Steps.some((s) => s.type === "dialogue_listen")).toBe(false);
  });

  it("returns null when any token is unknown (rejects partial 50-80% overlap)", () => {
    expect(selectComprehensibleDialogueWithSource(SAMPLE_DIALOGUES, ["bayto", "maye"])).toBeNull();
    // 4/5 tokens (80%) still has 1 unknown token ("afrem") -> rejected
    expect(
      selectComprehensibleDialogueWithSource([SAMPLE_DIALOGUES[0]], ["slomo", "ono", "esmi", "yo"])
    ).toBeNull();
  });

  it("includes dialogue_listen with context badge and length-matched options when 100% known", () => {
    const round3Steps = buildLessonSteps(
      SAMPLE_WORDS,
      SAMPLE_WORDS,
      SAMPLE_DIALOGUES,
      { mode: "silent", states: {} },
      true,
      {
        learnedLessonWords: 8,
        totalLessonWords: 40,
        knownWordKeys: ["slomo", "ono", "esmi", "afrem", "yo"],
        batchWordKeys: ["slomo"],
        lessonOrderById: { lesson_03_slomo: 1 },
      }
    );
    const dialogueStep = round3Steps.find(isDialogueLessonStep);
    expect(dialogueStep).toBeDefined();
    expect(dialogueStep?.sentence.id).toBe("s1");
    expect(dialogueStep?.dialogueContextLabel).toBe("Herken de zin");
    expect(dialogueStep?.options).toHaveLength(4);
  });

  it("sets 'Herhaling uit les X' badge on fallback and skips Block D if fewer than 4 length-matched options exist", () => {
    const fbSteps = buildLessonSteps(
      SAMPLE_WORDS,
      SAMPLE_WORDS,
      [],
      { mode: "silent", states: {} },
      true,
      {
        learnedLessonWords: 8,
        totalLessonWords: 24,
        knownWordKeys: ["slomo", "ono", "esmi", "afrem", "yo"],
        fallbackDialogueSentences: SAMPLE_DIALOGUES,
        lessonOrderById: { lesson_03_slomo: 1 },
      }
    );
    const fbStep = fbSteps.find(isDialogueLessonStep);
    expect(fbStep?.isFallbackDialogue).toBe(true);
    expect(fbStep?.dialogueContextLabel).toBe("Herhaling uit les 1");

    // Only 2 short sentences available -> cannot build 4 length-matched options -> cleanly skipped
    const sparseSteps = buildLessonSteps(
      SAMPLE_WORDS,
      SAMPLE_WORDS,
      SAMPLE_DIALOGUES.slice(0, 2),
      { mode: "silent", states: {} },
      true,
      {
        learnedLessonWords: 8,
        totalLessonWords: 24,
        knownWordKeys: ["slomo", "ono", "esmi", "afrem", "yo"],
      }
    );
    expect(sparseSteps.some(isDialogueLessonStep)).toBe(false);
  });
});
