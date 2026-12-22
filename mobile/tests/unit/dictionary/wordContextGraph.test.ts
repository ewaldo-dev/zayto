import type { DictionaryWordEntry } from "../../../src/core/db/repositories/WordRepository";
import type { SentenceRow } from "../../../src/db/schema";
import { buildWordDetailContext } from "../../../src/features/dictionary/wordContextGraph";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeEntry(
  id: string,
  overrides: {
    suraytLat: string;
    suraytLatSearch?: string;
    suraytSerto?: string;
    suraytSertoUnvocalized?: string;
    pluralLat?: string | null;
    pluralSerto?: string | null;
    translationNl: string;
    lessonId?: string;
    lessonOrderIndex?: number;
    learningState?: "new" | "learning" | "mastered";
  }
): DictionaryWordEntry {
  const base = SAMPLE_WORDS[0];
  return {
    word: {
      ...base,
      id,
      lessonId: overrides.lessonId ?? "lesson_14",
      suraytLat: overrides.suraytLat,
      suraytLatSearch: overrides.suraytLatSearch ?? overrides.suraytLat.toLowerCase(),
      suraytSerto: overrides.suraytSerto ?? "",
      suraytSertoUnvocalized: overrides.suraytSertoUnvocalized ?? "",
      pluralLat: overrides.pluralLat ?? null,
      pluralSerto: overrides.pluralSerto ?? null,
      translationNl: overrides.translationNl,
    },
    lessonTitleNl: "Les 14: Bij de Dokter",
    lessonOrderIndex: overrides.lessonOrderIndex ?? 14,
    lessons: [
      {
        lessonId: overrides.lessonId ?? "lesson_14",
        titleNl: "Les 14: Bij de Dokter",
        orderIndex: overrides.lessonOrderIndex ?? 14,
        cefrLevel: "A2",
        contextTranslationNl: null,
      },
    ],
    learningState: overrides.learningState ?? "new",
    repetitions: overrides.learningState && overrides.learningState !== "new" ? 3 : 0,
    hasConjugations: false,
  };
}

describe("wordContextGraph", () => {
  const ear = makeEntry("w_adno", {
    suraytLat: "aḏno",
    suraytLatSearch: "adno adhno",
    suraytSerto: "ܐܰܕ݂ܢܳܐ",
    suraytSertoUnvocalized: "ܐܕܢܐ",
    pluralLat: "aḏne, aḏnoṯe",
    pluralSerto: "ܐܰܕ݂ܢܶܐ, ܐܰܕ݂ܢܳܬ݂ܶܐ",
    translationNl: "oor",
    lessonId: "lesson_07",
    lessonOrderIndex: 7,
    learningState: "learning",
  });

  const earache = makeEntry("w_oorpijn", {
    suraytLat: "nqoro di aḏno",
    suraytLatSearch: "nqoro di adno nqoro di adhno",
    suraytSerto: "ܢܩܳܪܳܐ ܕܺܝ ܐܰܕ݂ܢܳܐ",
    suraytSertoUnvocalized: "ܢܩܪܐ ܕܝ ܐܕܢܐ",
    translationNl: "oorpijn",
  });

  const toothache = makeEntry("w_tandpijn", {
    suraytLat: "nqoro du caršo",
    suraytLatSearch: "nqoro du carso",
    translationNl: "tandpijn",
  });

  const headache = makeEntry("w_hoofdpijn", {
    suraytLat: "nqoro du rišo",
    suraytLatSearch: "nqoro du riso",
    translationNl: "hoofdpijn",
  });

  const blood = makeEntry("w_bloed", {
    suraytLat: "admo",
    suraytLatSearch: "admo",
    translationNl: "bloed",
  });

  const thisMorning = makeEntry("w_vanochtend", {
    suraytLat: "adṣafro",
    suraytLatSearch: "adsafro",
    translationNl: "vanochtend",
  });

  const catalog = [ear, earache, toothache, headache, blood, thisMorning];

  test("links base word 'oor' to multi-word expression 'oorpijn' and rejects tautological sentences", () => {
    const tautologicalSentence: SentenceRow = {
      id: "s_taut",
      lessonId: "lesson_07",
      sourceSection: "7.1",
      suraytLat: "aḏno",
      suraytSerto: "ܐܰܕ݂ܢܳܐ",
      suraytSertoUnvocalized: "ܐܕܢܐ",
      translationNl: "oor",
      translationEn: "",
      translationDe: "",
      cefrLevel: "A1",
      category: "vocab",
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: 0,
      audioLocal: null,
      wordTokensJson: "[]",
      sentenceKind: "dialogue",
      audioBytes: null,
      buildChunksJson: null,
      sourceOrder: 0,
    };

    const pluralSentence: SentenceRow = {
      id: "s_plural",
      lessonId: "lesson_07",
      sourceSection: "7.2",
      suraytLat: "Kocayni an aḏne di emi.",
      suraytSerto: "ܟܳܥܰܝܢܺܝ ܐܰܢ ܐܰܕ݂ܢܶܐ ܕܺܝ ܐܶܡܺܝ.",
      suraytSertoUnvocalized: "ܟܥܝܢܝ ܐܢ ܐܕܢܐ ܕܝ ܐܡܝ",
      translationNl: "De oren van mijn moeder doen pijn.",
      translationEn: "",
      translationDe: "",
      cefrLevel: "A1",
      category: "dialoog",
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: 0,
      audioLocal: null,
      wordTokensJson: "[]",
      sentenceKind: "dialogue",
      audioBytes: null,
      buildChunksJson: null,
      sourceOrder: 0,
    };

    const ctx = buildWordDetailContext(ear.word, catalog, [tautologicalSentence, pluralSentence]);

    expect(ctx.expressions.map((e) => e.word.id)).toEqual(["w_oorpijn"]);
    expect(ctx.exampleSentences.map((s) => s.id)).toEqual(["s_plural"]);
    expect(ctx.componentWords).toEqual([]);
  });

  test("links expression 'oorpijn' back to component 'oor' with SRS state and excludes unrelated lesson peers", () => {
    const ctx = buildWordDetailContext(earache.word, catalog, []);

    expect(ctx.componentWords.map((c) => c.word.id)).toEqual(["w_adno"]);
    expect(ctx.componentWords[0].learningState).toBe("learning");

    const relatedIds = ctx.relatedWords.map((r) => r.word.id);
    expect(relatedIds).toContain("w_tandpijn");
    expect(relatedIds).toContain("w_hoofdpijn");
    expect(relatedIds).not.toContain("w_bloed");
    expect(relatedIds).not.toContain("w_vanochtend");
  });

  test("matches dahwo to dukano du dahwo but never to d howe or other consonant-skeleton collisions", () => {
    const dahwo = makeEntry("w_dahwo", {
      suraytLat: "dahwo",
      suraytLatSearch: "dahwo",
      suraytSerto: "ܕܰܗܘܐ",
      suraytSertoUnvocalized: "ܕܗܘܐ",
      translationNl: "goud",
    });
    const dHowe = makeEntry("w_dhowe", {
      suraytLat: "d howe",
      suraytLatSearch: "d howe",
      suraytSerto: "ܕܗܳܘܶܐ",
      suraytSertoUnvocalized: "ܕܗܘܐ",
      translationNl: "(dat) hij wordt",
    });
    const jeweler = makeEntry("w_dukano_dahwo", {
      suraytLat: "dukano du dahwo",
      suraytLatSearch: "dukano du dahwo",
      suraytSerto: "ܕܘܟܰܢܐ ܕܘ ܕܰܗܘܐ",
      suraytSertoUnvocalized: "ܕܘܟܢܐ ܕܘ ܕܗܘܐ",
      translationNl: "juwelierszaak",
    });
    const hoto = makeEntry("w_hoto", {
      suraytLat: "ḥoṯo",
      suraytLatSearch: "hoto",
      suraytSerto: "ܚܳܬ݂ܐ",
      suraytSertoUnvocalized: "ܚܬܐ",
      translationNl: "zus",
    });
    const hatoExpr = makeEntry("w_hato_expr", {
      suraytLat: "bayto ḥaṯo",
      suraytLatSearch: "bayto hato",
      suraytSerto: "ܒܰܝܬܐ ܚܰܬ݂ܐ",
      suraytSertoUnvocalized: "ܒܝܬܐ ܚܬܐ",
      translationNl: "nieuw huis",
    });

    const collisionCatalog = [dahwo, dHowe, jeweler, hoto, hatoExpr];

    const dahwoCtx = buildWordDetailContext(dahwo.word, collisionCatalog, []);
    expect(dahwoCtx.expressions.map((e) => e.word.id)).toEqual(["w_dukano_dahwo"]);
    expect(dahwoCtx.expressions.map((e) => e.word.id)).not.toContain("w_dhowe");

    const dHoweCtx = buildWordDetailContext(dHowe.word, collisionCatalog, []);
    expect(dHoweCtx.componentWords.map((c) => c.word.id)).not.toContain("w_dahwo");

    const hotoCtx = buildWordDetailContext(hoto.word, collisionCatalog, []);
    expect(hotoCtx.expressions).toEqual([]);
  });
});
