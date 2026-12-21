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

  it("defensively blocks unmigrated legacy rows (instructions, colons, empty NL, huge audio)", () => {
    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "legacy_mouse",
          translationNl: "Laat de muis over de afbeeldingen bewegen om hun namen te leren.",
        })
      )
    ).toBe(false);

    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "legacy_colon",
          translationNl: "Luister nu naar het gesprek:   ",
        })
      )
    ).toBe(false);

    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "legacy_title",
          suraytLat: "Šlomo",
          translationNl: "Hallo",
          audioBytes: 359_443,
        })
      )
    ).toBe(false);

    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "legacy_empty_nl",
          translationNl: "   \u200b  ",
        })
      )
    ).toBe(false);

    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "legacy_no_audio",
          audioUrl: null,
        })
      )
    ).toBe(false);
  });

  it("enforces exact audio-byte boundaries and ignores corrupt audioBytes values", () => {
    // 2 words: exact effective bytes/word boundary (70_000 B = 35_000 B/w) allowed, 70_002 blocked
    expect(
      isDialogueSentenceEligible(
        makeSentence({ id: "b1", suraytLat: "Tawdi ṭawwo", audioBytes: 70_000 })
      )
    ).toBe(true);
    expect(
      isDialogueSentenceEligible(
        makeSentence({ id: "b2", suraytLat: "Tawdi ṭawwo", audioBytes: 70_002 })
      )
    ).toBe(false);
    // 2 words at 100_001 B is also blocked by both rules
    expect(
      isDialogueSentenceEligible(
        makeSentence({ id: "b2b", suraytLat: "Tawdi ṭawwo", audioBytes: 100_001 })
      )
    ).toBe(false);

    // 4 words: 140_000 (35_000 B/w) allowed, 150_000 blocked
    expect(
      isDialogueSentenceEligible(
        makeSentence({ id: "b3", suraytLat: "Ono koṯeno mu bayto", audioBytes: 140_000 })
      )
    ).toBe(true);
    expect(
      isDialogueSentenceEligible(
        makeSentence({ id: "b4", suraytLat: "Ono koṯeno mu bayto", audioBytes: 150_000 })
      )
    ).toBe(false);

    // Corrupt audioBytes values do not crash or falsely reject valid dialogue
    expect(isDialogueSentenceEligible(makeSentence({ id: "b5", audioBytes: Number.NaN }))).toBe(
      true
    );
    expect(isDialogueSentenceEligible(makeSentence({ id: "b6", audioBytes: -1 }))).toBe(true);
    expect(isDialogueSentenceEligible(makeSentence({ id: "b7", audioBytes: 0 }))).toBe(true);
  });

  it("blocks numbered vocab-list items and short slash paradigms from lesson_07_suqo", () => {
    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "v1",
          lessonId: "lesson_07_suqo",
          suraytLat: "4. cayno / cayne, caynoṯe",
          translationNl: "oog",
          audioBytes: 16_600,
        })
      )
    ).toBe(false);
    expect(
      isDialogueSentenceEligible(
        makeSentence({
          id: "v2",
          lessonId: "lesson_07_suqo",
          suraytLat: "11. druco / drucone",
          translationNl: "arm",
          audioBytes: 15_346,
        })
      )
    ).toBe(false);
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
      makeSentence({ id: "t1", suraytLat: "Šlomo", translationNl: "Hallo", audioBytes: 359_443 }),
      makeSentence({ id: "t2", sentenceKind: "title_audio", translationNl: "familie" }),
      makeSentence({ id: "i1", translationNl: "Laat de muis over de afbeeldingen bewegen." }),
      makeSentence({ id: "i2", translationNl: "Luister nu naar het gesprek:" }),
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

  it("picks only from the 4 clean rows even when surrounded by 10 ineligible rows", () => {
    const cleanIds = new Set(["c1", "c2", "c3", "c4"]);
    const mixed: SentenceRow[] = [
      makeSentence({ id: "j1", sentenceKind: "title_audio", translationNl: "eten" }),
      makeSentence({ id: "j2", sentenceKind: "instruction", translationNl: "Klik op de knop." }),
      makeSentence({ id: "j3", translationNl: "Hieronder ziet u een schema." }),
      makeSentence({
        id: "j4",
        suraytLat: "Iqarṯo",
        translationNl: "familie",
        audioBytes: 527_967,
      }),
      makeSentence({ id: "j5", translationNl: "" }),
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
