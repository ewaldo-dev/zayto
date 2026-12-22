import { SentenceRow } from "../../../src/db/schema";
import {
  buildLengthMatchedDialogueOptions,
  countRawSpokenWords,
  evaluateSentenceCoreKnowledge,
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
    sentenceKind: "conversation",
    audioBytes: 40_000,
    buildChunksJson: null,
    sourceOrder: 0,
    ...overrides,
  };
}

describe("dialogueSelector strict 0-unknown-core and length-matched option invariants", () => {
  it("rejects repeated-word token spam (e.g., slomo repeated in a 17-word paragraph)", () => {
    const longRepeated = makeSentence(
      "s_long_repeat",
      "Šlomo šlomo šlomo šlomo drele aclayye bëṯër me dë mšayalle bu šlomo friši kul cwodayḏe.",
      "Hij begroette hen en na een lang gesprek ging iedereen naar zijn werk."
    );
    expect(selectComprehensibleDialogueWithSource([longRepeated], ["slomo"])).toBeNull();
  });

  it("blocks the 1-letter-particle loophole (<=10 tokens but >10 raw spoken words)", () => {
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
        ["ha", "yawmo", "afrem", "konofaq", "li", "suqo", "aday", "saro", "bayto"]
      )
    ).toBeNull();
  });

  it("enforces 100% coverage (0 unknown tokens) on token-fallback path and rejects 50% partial matches", () => {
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
    // 5/10 (50%) MUST be rejected under the 0-unknown-core policy
    expect(
      selectComprehensibleDialogueWithSource([tenWord], ["aa", "bb", "cc", "dd", "ee"])
    ).toBeNull();
    // 10/10 (100%) passes
    expect(
      selectComprehensibleDialogueWithSource(
        [tenWord],
        ["aa", "bb", "cc", "dd", "ee", "ff", "gg", "hh", "ii", "jj"]
      )?.sentence.id
    ).toBe("s_10");
    // 11 words still exceeds MAX_DIALOGUE_WORDS
    expect(
      selectComprehensibleDialogueWithSource(
        [elevenWord],
        ["aa", "bb", "cc", "dd", "ee", "ff", "gg", "hh", "ii", "jj", "kk"]
      )
    ).toBeNull();
  });

  it("blocks s_u06_30303a16ba when any core word is unlinked or unlearned (even with narrative bypassed)", () => {
    const architect = makeSentence(
      "s_u06_30303a16ba",
      "U aršitakt ršëmle plan d bayto alle xud abici.",
      "De architect heeft een plattegrond getekend naar hun wensen.",
      ["arsitakt", "rsemle", "plan", "bayto", "alle", "xud", "abici"],
      { lessonId: "lesson_06_bayto", sentenceKind: "conversation" }
    );
    const links = [
      { tokenNorm: "arsitakt", wordId: "w_06b_arsitakt", isCore: true },
      { tokenNorm: "rsemle", wordId: "w_06b_rsemle", isCore: true },
      { tokenNorm: "plan", wordId: "w_06b_plan", isCore: true },
      { tokenNorm: "bayto", wordId: "w_03_bayto", isCore: true },
      { tokenNorm: "abici", wordId: "w_06_abici", isCore: true },
      { tokenNorm: "alle", wordId: null, isCore: false },
      { tokenNorm: "xud", wordId: null, isCore: false },
    ];

    // Learner knows bayto + abici only -> rejected
    expect(
      selectComprehensibleDialogueWithSource([architect], [], {
        knownWordIds: ["w_03_bayto", "w_06_abici"],
        batchWordIds: ["w_06_abici"],
        sentenceWordLinks: { [architect.id]: links },
      })
    ).toBeNull();

    // Unlinked core sentinel (wordId: null, isCore: true) always rejects
    const evalWithSentinel = evaluateSentenceCoreKnowledge(
      [
        { tokenNorm: "bayto", wordId: "w_03_bayto", isCore: true },
        { tokenNorm: "saboke", wordId: null, isCore: true },
      ],
      new Set(["w_03_bayto"])
    );
    expect(evalWithSentinel.allCoreKnown).toBe(false);

    // Narrative sentence_kind is always filtered out by default
    const narrativeRow = makeSentence(
      "s_u06_30303a16ba",
      "U aršitakt ršëmle plan d bayto alle xud abici.",
      "De architect heeft een plattegrond getekend naar hun wensen.",
      ["arsitakt", "rsemle", "plan", "bayto", "alle", "xud", "abici"],
      { lessonId: "lesson_06_bayto", sentenceKind: "narrative" }
    );
    expect(
      selectComprehensibleDialogueWithSource([narrativeRow], [], {
        knownWordIds: ["w_06b_arsitakt", "w_06b_rsemle", "w_06b_plan", "w_03_bayto", "w_06_abici"],
        sentenceWordLinks: { [narrativeRow.id]: links },
      })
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

  it("includes and prefers sentences containing current-round batchWords when both are 100% known", () => {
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
      ["slomo", "ono", "afrem", "tawdi", "galabe"],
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

    const ownResult = selectComprehensibleDialogueWithSource(
      [ownMatch],
      ["slomo", "tawdi", "matay"],
      { fallbackCandidates: [fallbackUnseen] }
    );
    expect(ownResult).toEqual({ sentence: ownMatch, isFallback: false });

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

  it("enforces maxDeltaWords=3, never widens to Tier 4 long sentences, and deduplicates twin phrases", () => {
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
    const twinCount = options.filter(
      (o) => o.wordId === "d_twin_a" || o.wordId === "d_twin_b"
    ).length;
    expect(twinCount).toBeLessThanOrEqual(1);

    // Sparse lesson with long sentences (>10 words) MUST return [] (Tier 4 removed)
    const sparsePool: SentenceRow[] = [
      target,
      makeSentence("s_short_2", "Hawxa qadiri fëtḥi dukano.", "Zo openden zij een winkel."),
      makeSentence("s_mid_1", "aa bb cc dd ee ff gg hh ii jj kk", "Elf woorden zin."),
      makeSentence("s_mid_2", "aa bb cc dd ee ff gg hh ii jj kk ll", "Twaalf woorden zin."),
    ];
    expect(buildLengthMatchedDialogueOptions(target, sparsePool, "wide")).toEqual([]);

    // Short sentence with delta > 3 words (target=3 words vs 8 words, delta=5) MUST be rejected
    const deltaTooWide: SentenceRow[] = [
      target,
      makeSentence("s_ok_1", "Šlomo, Matay.", "Hallo, Matay."),
      makeSentence("s_ok_2", "Mën kosaymitu?", "Wat doen jullie?"),
      makeSentence("s_far_8", "aa bb cc dd ee ff gg hh", "Acht woorden zin."),
    ];
    expect(buildLengthMatchedDialogueOptions(target, deltaTooWide, "delta")).toEqual([]);

    // Duplicate NL pool returns [] rather than duplicate answer buttons
    const dupNlPool = [
      target,
      makeSentence("dup_1", "Een twee.", "Dank je wel, het gaat goed."),
      makeSentence("dup_2", "Drie vier.", "Dank je wel, het gaat goed."),
    ];
    expect(buildLengthMatchedDialogueOptions(target, dupNlPool, "dup")).toEqual([]);
  });
});
