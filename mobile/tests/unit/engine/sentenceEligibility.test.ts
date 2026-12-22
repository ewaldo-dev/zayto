import { SentenceRow } from "../../../src/db/schema";
import { buildLessonSteps } from "../../../src/engine/lessonSession";
import {
  deduplicateDialogueSentences,
  filterEligibleDialogueSentences,
  isDialogueSentenceEligible,
} from "../../../src/engine/sentenceEligibility";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeSentence(overrides: Partial<SentenceRow> & { id: string }): SentenceRow {
  return {
    lessonId: "lesson_03_slomo",
    sourceSection: "1.3.1",
    suraytLat: `Mën kosaymitu ${overrides.id}?`,
    suraytSerto: "ܡܷܢ ܟܳܣܰܝܡܺܝܬܽܘ ܗܰܪܟܶܐ؟",
    suraytSertoUnvocalized: "ܡܢ ܟܣܝܡܝܬܘ ܗܪܟܐ",
    translationNl: `Vertaling ${overrides.id}`,
    translationEn: "",
    translationDe: "",
    cefrLevel: "A1",
    category: "dialoog",
    audioUrl: `https://textbook.surayt.com/files/${overrides.id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    wordTokensJson: '["men","kosaymitu","harke"]',
    sentenceKind: "dialogue",
    audioBytes: 35_000,
    buildChunksJson: null,
    sourceOrder: 0,
    ...overrides,
  };
}

describe("sentenceEligibility", () => {
  it("rejects explicitly classified non-dialogue sentenceKind values", () => {
    expect(
      isDialogueSentenceEligible(makeSentence({ id: "t1", sentenceKind: "title_audio" }))
    ).toBe(false);
    expect(
      isDialogueSentenceEligible(makeSentence({ id: "i1", sentenceKind: "instruction" }))
    ).toBe(false);
    expect(
      isDialogueSentenceEligible(makeSentence({ id: "e1", sentenceKind: "empty_translation" }))
    ).toBe(false);
  });

  it("rejects dialogue rows missing audioUrl, suraytLat, or translationNl", () => {
    expect(
      isDialogueSentenceEligible(makeSentence({ id: "no_nl", translationNl: "   \u200b  " }))
    ).toBe(false);
    expect(
      isDialogueSentenceEligible(makeSentence({ id: "no_lat", suraytLat: "  \u00ad  " }))
    ).toBe(false);
    expect(isDialogueSentenceEligible(makeSentence({ id: "no_audio", audioUrl: null }))).toBe(
      false
    );
    expect(isDialogueSentenceEligible(makeSentence({ id: "empty_audio", audioUrl: "   " }))).toBe(
      false
    );
  });

  it("deduplicates on audioUrl, normalized Dutch translation, and normalized Surayt Latin", () => {
    const dups: SentenceRow[] = [
      makeSentence({
        id: "d1",
        suraytLat: "Tawdi ġalabe.",
        audioUrl: "https://textbook.surayt.com/files/21214.mp3",
        translationNl: "Dank je wel.",
      }),
      makeSentence({
        id: "d2",
        suraytLat: "Andere zin.",
        audioUrl: "https://textbook.surayt.com/files/21214.mp3?v=2",
        translationNl: "Andere tekst",
      }),
      makeSentence({
        id: "d3",
        suraytLat: "Nog een zin.",
        audioUrl: "https://textbook.surayt.com/files/99999.mp3",
        translationNl: "  dank \u200bje   wel. ",
      }),
      makeSentence({
        id: "d3b",
        suraytLat: "Tawdi galabe!",
        audioUrl: "https://textbook.surayt.com/files/77777.mp3",
        translationNl: "Heel erg bedankt.",
      }),
      makeSentence({
        id: "d4",
        suraytLat: "Hat mayko koṯat?",
        audioUrl: "https://textbook.surayt.com/files/88888.mp3",
        translationNl: "Waar kom je vandaan?",
      }),
    ];
    expect(deduplicateDialogueSentences(dups).map((s) => s.id)).toEqual(["d1", "d4"]);
  });

  it("skips Block D when only ineligible titles, instructions, and duplicates are provided", () => {
    const junkPool: SentenceRow[] = [
      makeSentence({ id: "t1", sentenceKind: "title_audio", translationNl: "Hallo" }),
      makeSentence({ id: "t2", sentenceKind: "title_audio", translationNl: "familie" }),
      makeSentence({
        id: "i1",
        sentenceKind: "instruction",
        translationNl: "Laat de muis over de afbeeldingen bewegen.",
      }),
      makeSentence({
        id: "i2",
        sentenceKind: "instruction",
        translationNl: "Luister nu naar het gesprek:",
      }),
      makeSentence({
        id: "dup1",
        audioUrl: "https://textbook.surayt.com/files/same.mp3",
        translationNl: "Echte zin één",
      }),
      makeSentence({
        id: "dup2",
        audioUrl: "https://textbook.surayt.com/files/same.mp3",
        translationNl: "Echte zin één",
      }),
      makeSentence({ id: "ok2", translationNl: "Echte zin twee" }),
      makeSentence({ id: "ok3", translationNl: "Echte zin drie" }),
    ];

    expect(filterEligibleDialogueSentences(junkPool)).toHaveLength(3);

    const steps = buildLessonSteps(SAMPLE_WORDS, SAMPLE_WORDS, junkPool, {
      mode: "silent",
      states: {},
    });
    expect(steps.some((s) => s.type === "dialogue_listen")).toBe(false);
  });

  it("picks only from the 4 clean rows even when surrounded by ineligible rows", () => {
    const cleanIds = new Set(["c1", "c2", "c3", "c4"]);
    const mixed: SentenceRow[] = [
      makeSentence({ id: "j1", sentenceKind: "title_audio", translationNl: "eten" }),
      makeSentence({ id: "j2", sentenceKind: "instruction", translationNl: "Klik op de knop." }),
      makeSentence({
        id: "j3",
        sentenceKind: "instruction",
        translationNl: "Hieronder ziet u een schema.",
      }),
      makeSentence({ id: "j4", sentenceKind: "title_audio", translationNl: "familie" }),
      makeSentence({ id: "j5", sentenceKind: "empty_translation", translationNl: "" }),
      makeSentence({ id: "c1", translationNl: "Eerste schone zin" }),
      makeSentence({ id: "c2", translationNl: "Tweede schone zin" }),
      makeSentence({ id: "c3", translationNl: "Derde schone zin" }),
      makeSentence({ id: "c4", translationNl: "Vierde schone zin" }),
    ];

    const steps = buildLessonSteps(SAMPLE_WORDS, SAMPLE_WORDS, mixed, {
      mode: "silent",
      states: {},
    });
    const dialogueStep = steps.find((s) => s.type === "dialogue_listen");
    expect(dialogueStep).toBeDefined();
    expect(cleanIds.has(dialogueStep!.sentence!.id)).toBe(true);
    expect(dialogueStep!.options).toHaveLength(4);
    expect(new Set(dialogueStep!.options.map((o) => o.labelPrimary)).size).toBe(4);
  });
});
