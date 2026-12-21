import { SentenceRow } from "../../../src/db/schema";
import { selectComprehensibleDialogueWithSource } from "../../../src/engine/dialogueSelector";
import { buildLessonSteps } from "../../../src/engine/lessonSession";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeSentence(id: string, suraytLat: string, nl: string, tokens: string[]): SentenceRow {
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
    sentenceKind: "dialogue",
    audioBytes: 42_000,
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

describe("Block D dialogue listening gate and comprehensible selection", () => {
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
        knownWordKeys: ["slomo", "ono", "esmi"],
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
        knownWordKeys: ["slomo", "ono", "esmi", "tawdi"],
      }
    );
    expect(round2Steps.some((s) => s.type === "dialogue_listen")).toBe(false);
  });

  it("returns null when no dialogue sentence meets >=2 unique matches and >=50% coverage", () => {
    const picked = selectComprehensibleDialogueWithSource(SAMPLE_DIALOGUES, ["bayto", "maye"]);
    expect(picked).toBeNull();

    // 1 match out of 4 content tokens (25%) must be rejected
    expect(selectComprehensibleDialogueWithSource([SAMPLE_DIALOGUES[0]], ["slomo"])).toBeNull();
  });

  it("includes dialogue_listen with length-matched options when coverage >= 50%", () => {
    const round3Steps = buildLessonSteps(
      SAMPLE_WORDS,
      SAMPLE_WORDS,
      SAMPLE_DIALOGUES,
      { mode: "silent", states: {} },
      true,
      {
        learnedLessonWords: 8,
        totalLessonWords: 40,
        knownWordKeys: ["slomo", "ono", "esmi", "yo"],
        batchWordKeys: ["slomo"],
      }
    );
    const dialogueStep = round3Steps.find((s) => s.type === "dialogue_listen");
    expect(dialogueStep).toBeDefined();
    expect(dialogueStep?.sentence?.id).toBe("s1");
    expect(dialogueStep?.options).toHaveLength(4);
  });
});
