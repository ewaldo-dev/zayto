import { SentenceRow } from "../../../src/db/schema";
import {
  buildLengthMatchedDialogueOptions,
  countRawSpokenWords,
  isSentenceNeedingPractice,
  isSentenceShortEnough,
  selectComprehensibleDialogueWithSource,
} from "../../../src/engine/dialogueSelector";

function makeSentence(
  id: string,
  suraytLat: string,
  translationNl: string,
  tokens?: string[],
  overrides: Partial<SentenceRow> = {}
): SentenceRow {
  return {
    id,
    lessonId: "lesson_03_slomo",
    sourceSection: "1.3.1",
    suraytLat,
    suraytSerto: "ܫܠܳܡܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    translationNl,
    translationEn: translationNl,
    translationDe: "",
    cefrLevel: "A1",
    category: "dialoog",
    audioUrl: `https://textbook.surayt.com/files/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    wordTokensJson: JSON.stringify(
      tokens ?? suraytLat.split(/[\s,.?!:;()/-]+/).filter((t) => t.length >= 2)
    ),
    sentenceKind: "dialogue",
    audioBytes: 40_000,
    ...overrides,
  };
}

describe("dialogueSelector edge cases and weird-user habits", () => {
  it("rejects repeated-word token spam (e.g., šlomo repeated in a 17-word paragraph)", () => {
    const longRepeated = makeSentence(
      "s_long_repeat",
      "Šlomo šlomo šlomo šlomo drele aclayye bëṯër me dë mšayalle bu šlomo friši kul cwodayḏe.",
      "Hij begroette hen en na een lang gesprek ging iedereen naar zijn werk."
    );
    expect(selectComprehensibleDialogueWithSource([longRepeated], ["slomo"])).toBeNull();
  });

  it("blocks the 1-letter-particle loophole (<=10 tokens but >10 raw spoken words)", () => {
    // 9 tokens (len >= 2) + 5 single-letter particles (b, u, w, u, i) = 14 raw words
    const particleHeavy = makeSentence(
      "s_particles",
      "B ḥa yawmo u Afrem konofaq li šuqo w u Aday i Saro.",
      "Op een dag gaat Afrem naar de stad met Aday en Saro.",
      ["ha", "yawmo", "afrem", "konofaq", "li", "suqo", "aday", "saro", "bayto"]
    );
    expect(countRawSpokenWords(particleHeavy)).toBe(13);
    expect(isSentenceShortEnough(particleHeavy)).toBe(false);
    expect(
      selectComprehensibleDialogueWithSource(
        [particleHeavy],
        ["yawmo", "afrem", "konofaq", "suqo", "aday", "saro"]
      )
    ).toBeNull();
  });

  it("enforces exact word-count and 50% unique-coverage boundaries", () => {
    const oneWord = makeSentence("s_1", "Ṭawwo.", "Goed.", ["tawwo"]);
    const twoWord = makeSentence("s_2", "Tawdi ġalabe.", "Heel erg bedankt.", ["tawdi", "galabe"]);
    const tenWord = makeSentence("s_10", "aa bb cc dd ee ff gg hh ii jj", "Tien woorden zin", [
      "aa",
      "bb",
      "cc",
      "dd",
      "ee",
      "ff",
      "gg",
      "hh",
      "ii",
      "jj",
    ]);
    const elevenWord = makeSentence("s_11", "aa bb cc dd ee ff gg hh ii jj kk", "Elf woorden zin", [
      "aa",
      "bb",
      "cc",
      "dd",
      "ee",
      "ff",
      "gg",
      "hh",
      "ii",
      "jj",
      "kk",
    ]);

    expect(selectComprehensibleDialogueWithSource([oneWord], ["tawwo"])).toBeNull();
    expect(
      selectComprehensibleDialogueWithSource([twoWord], ["tawdi", "galabe"])?.sentence.id
    ).toBe("s_2");
    expect(
      selectComprehensibleDialogueWithSource([tenWord], ["aa", "bb", "cc", "dd", "ee"])?.sentence.id
    ).toBe("s_10");
    expect(selectComprehensibleDialogueWithSource([tenWord], ["aa", "bb", "cc", "dd"])).toBeNull();
    expect(
      selectComprehensibleDialogueWithSource(
        [elevenWord],
        ["aa", "bb", "cc", "dd", "ee", "ff", "gg", "hh", "ii", "jj", "kk"]
      )
    ).toBeNull();
  });

  it("normalizes invisible characters and Surayt diacritics safely", () => {
    const dirty = makeSentence("s_dirty", "Š\u00adlomo, \u200btaw\ufeffdi!", "Hallo, bedankt!", [
      "š\u00adlomo",
      "taw\u200bdi",
    ]);
    expect(selectComprehensibleDialogueWithSource([dirty], ["šlomo", "tawdi"])?.sentence.id).toBe(
      "s_dirty"
    );
  });

  it("falls back to raw Latin tokenization when wordTokensJson is malformed or empty", () => {
    const broken = makeSentence("s_broken", "Šlomo, Afrem!", "Hallo, Afrem!", undefined, {
      wordTokensJson: "{not valid json",
    });
    const emptyArr = makeSentence("s_empty_arr", "Tawdi, ġalabe!", "Heel erg bedankt!", undefined, {
      wordTokensJson: "[]",
    });
    expect(selectComprehensibleDialogueWithSource([broken], ["slomo", "afrem"])?.sentence.id).toBe(
      "s_broken"
    );
    expect(
      selectComprehensibleDialogueWithSource([emptyArr], ["tawdi", "galabe"])?.sentence.id
    ).toBe("s_empty_arr");
  });

  it("includes and prefers sentences containing current-round batchWords", () => {
    const noBatch = makeSentence("s_no_batch", "Šlomo, ono Afrem.", "Hallo, ik ben Afrem.", [
      "slomo",
      "ono",
      "afrem",
    ]);
    const withBatch = makeSentence(
      "s_with_batch",
      "Šlomo, tawdi ġalabe.",
      "Hallo, heel erg bedankt.",
      ["slomo", "tawdi", "galabe"]
    );
    const picked = selectComprehensibleDialogueWithSource(
      [noBatch, withBatch],
      ["slomo", "ono", "tawdi", "galabe"],
      { batchWordKeys: ["tawdi"] }
    )?.sentence;
    expect(picked?.id).toBe("s_with_batch");
  });

  it("applies Option A unmastered earlier-lesson fallback strictly (never when own match exists)", () => {
    const ownMatch = makeSentence("s_own", "Šlomo, tawdi.", "Hallo, bedankt.", ["slomo", "tawdi"]);
    const fallbackUnseen = makeSentence(
      "s_fb_unseen",
      "Šlomo, Matay.",
      "Hallo, Matay.",
      ["slomo", "matay"],
      { lessonId: "lesson_03_slomo" }
    );
    const fallbackOneHit = makeSentence(
      "s_fb_1hit",
      "Tawdi, ṭawwe na.",
      "Dank je wel, het gaat goed.",
      ["tawdi", "tawwe", "na"],
      { lessonId: "lesson_03_slomo" }
    );
    const fallbackRetired = makeSentence(
      "s_fb_retired",
      "Mën kosaymitu?",
      "Wat doen jullie?",
      ["men", "kosaymitu"],
      { lessonId: "lesson_03_slomo" }
    );

    // 1. Own lesson has a valid match -> NEVER falls back
    const ownResult = selectComprehensibleDialogueWithSource(
      [ownMatch],
      ["slomo", "tawdi", "matay"],
      {
        fallbackCandidates: [fallbackUnseen],
      }
    );
    expect(ownResult).toEqual({ sentence: ownMatch, isFallback: false });

    // 2. Own lesson has 0 matches, fallback sentence retired (2 clean hits, 0 lapses) -> returns null
    const retiredOnly = selectComprehensibleDialogueWithSource([], ["men", "kosaymitu"], {
      fallbackCandidates: [fallbackRetired],
      sentenceStates: {
        s_fb_retired: {
          status: "review",
          repetitions: 2,
          lapses: 0,
          correctStreak: 2,
          intervalDays: 4,
        },
      },
    });
    expect(retiredOnly).toBeNull();

    // 3. Lapsed-and-recovered rule: after 1 lapse, streak=2 STILL needs practice until streak=3
    expect(
      isSentenceNeedingPractice({
        status: "review",
        repetitions: 2,
        lapses: 1,
        correctStreak: 2,
        intervalDays: 4,
      })
    ).toBe(true);
    expect(
      isSentenceNeedingPractice({
        status: "review",
        repetitions: 3,
        lapses: 1,
        correctStreak: 3,
        intervalDays: 10,
      })
    ).toBe(false);

    // 4. Own lesson has 0 matches, fallback has 1 clean hit -> picks fallback
    const fbResult = selectComprehensibleDialogueWithSource([], ["tawdi", "tawwe", "na"], {
      fallbackCandidates: [fallbackRetired, fallbackOneHit],
      sentenceStates: {
        s_fb_retired: {
          status: "review",
          repetitions: 2,
          lapses: 0,
          correctStreak: 2,
          intervalDays: 4,
        },
        s_fb_1hit: {
          status: "learning",
          repetitions: 1,
          lapses: 0,
          correctStreak: 1,
          intervalDays: 1,
        },
      },
    });
    expect(fbResult).toEqual({ sentence: fallbackOneHit, isFallback: true });
  });

  it("matches distractor lengths, deduplicates twin Surayt phrases, and widens on sparse pools", () => {
    const target = makeSentence("t", "Tawdi, ṭawwe na.", "Dank je wel, het gaat goed.");
    const pool: SentenceRow[] = [
      target,
      makeSentence("d_short1", "Šlomo, Matay.", "Hallo, Matay."),
      makeSentence("d_short2", "Mën kosaymitu harke?", "Wat doen jullie hier?"),
      makeSentence("d_short3", "Hat mayko koṯat?", "Waar kom jij vandaan?"),
      makeSentence(
        "d_long1",
        "Drele šlomo aclayye bëṯër me dë mšayalle bu šlomo dë ḥḏoḏe friši w azze lu cwodayḏe.",
        "Hij begroette hen en na een lang gesprek ging ieder naar zijn werk."
      ),
      makeSentence("d_twin_a", "Ġalabe ṭawwo.", "Zeer goed."),
      makeSentence("d_twin_b", "Ġalabe ṭawwo!", "Heel goed."),
    ];

    const options = buildLengthMatchedDialogueOptions(target, pool, "opt");
    expect(options).toHaveLength(4);
    expect(options.some((o) => o.wordId === "d_long1")).toBe(false);
    // At most one of the twin "ġalabe ṭawwo" rows can ever appear
    const twinCount = options.filter(
      (o) => o.wordId === "d_twin_a" || o.wordId === "d_twin_b"
    ).length;
    expect(twinCount).toBeLessThanOrEqual(1);

    // Sparse lesson simulation (like lesson_19: only 2 short sentences <= 10 words)
    const sparsePool: SentenceRow[] = [
      target,
      makeSentence("s_short_2", "Hawxa qadiri fëtḥi dukano.", "Zo openden zij een winkel."),
      makeSentence("s_mid_1", "aa bb cc dd ee ff gg hh ii jj kk", "Elf woorden zin."),
      makeSentence("s_mid_2", "aa bb cc dd ee ff gg hh ii jj kk ll", "Twaalf woorden zin."),
    ];
    const widened = buildLengthMatchedDialogueOptions(target, sparsePool, "wide");
    expect(widened).toHaveLength(4);

    // Duplicate NL pool returns [] rather than duplicate answer buttons
    const dupNlPool = [
      target,
      makeSentence("dup_1", "Een twee.", "Dank je wel, het gaat goed."),
      makeSentence("dup_2", "Drie vier.", "Dank je wel, het gaat goed."),
    ];
    expect(buildLengthMatchedDialogueOptions(target, dupNlPool, "dup")).toEqual([]);
  });
});
