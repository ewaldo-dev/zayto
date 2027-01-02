import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../src/core/db/repositories/ParadigmRepository";
import type { ParadigmKind, VerbConjugationRow, WordRow } from "../../../src/db/schema";
import { buildLegacyParadigmGroup } from "../../../src/features/paradigms/model/legacyParadigmAdapter";
import {
  buildParadigmCategorySummaries,
  formatParadigmKindNl,
  formatParadigmPersonPillNl,
  formatParadigmPersonShortNl,
  formatParadigmTenseNl,
  groupParadigmsForCatalog,
  hasLearnerReviewedForms,
  PARADIGM_KIND_TO_CATEGORY,
  PARADIGM_LEARNER_DISCLAIMER_NL,
  resolveInitialSelectedPerson,
  resolveMissingPersons,
  selectAnchorForm,
} from "../../../src/features/paradigms/model/paradigmModel";

function makeForm(overrides: Partial<ParadigmFormEntry> = {}): ParadigmFormEntry {
  return {
    paradigmId: "par_1",
    person: "3sg_m",
    suraytLat: "abëc",
    suraytSerto: "ܐܰܒܷܥ",
    translationNl: "hij wilde",
    origin: "source",
    wordId: null,
    orderIndex: 1,
    audioUrl: null,
    audioAltUrl: null,
    ...overrides,
  };
}

function makeEntry(
  overrides: Partial<ParadigmEntry["paradigm"]> = {},
  forms: ParadigmFormEntry[] = [makeForm()]
): ParadigmEntry {
  return {
    paradigm: {
      id: "par_1",
      kind: "verb",
      nameNl: "willen",
      root: "ʾbc",
      stem: "I",
      tense: "past",
      noteNl: null,
      orderIndex: 1,
      ...overrides,
    },
    forms,
  };
}

describe("paradigmModel", () => {
  test("maps tenses and kinds to Dutch sentence-case labels", () => {
    expect(formatParadigmTenseNl("present")).toBe("Tegenwoordige tijd");
    expect(formatParadigmTenseNl("past")).toBe("Verleden tijd");
    expect(formatParadigmTenseNl("Presens")).toBe("Tegenwoordige tijd");
    expect(formatParadigmTenseNl("Preteritum")).toBe("Verleden tijd");
    expect(formatParadigmTenseNl(null)).toBeNull();

    expect(formatParadigmKindNl("verb")).toBe("Werkwoord");
    expect(formatParadigmKindNl("adjective")).toBe("Bijvoeglijk naamwoord");
    expect(formatParadigmKindNl("color")).toBe("Kleur");
    expect(formatParadigmKindNl("animal")).toBe("Dier");
    expect(formatParadigmKindNl("person")).toBe("Persoon");
    expect(formatParadigmKindNl("fixed")).toBe("Vaste vorm");
  });

  test("maps all 6 paradigm kinds into 3 categories and merges verb tenses by (root, stem)", () => {
    const allKinds: ParadigmKind[] = ["verb", "adjective", "color", "animal", "person", "fixed"];
    for (const kind of allKinds) {
      expect(["verbs", "adjectives", "other"]).toContain(PARADIGM_KIND_TO_CATEGORY[kind]);
    }
    expect(PARADIGM_KIND_TO_CATEGORY.color).toBe("other");

    const entries: ParadigmEntry[] = [
      makeEntry({
        id: "par_a1bc_i_present",
        kind: "verb",
        nameNl: "willen",
        root: "ʾbc",
        stem: "I",
        tense: "present",
        orderIndex: 1,
      }),
      makeEntry({
        id: "par_a1bc_i_past",
        kind: "verb",
        nameNl: "willen",
        root: "ʾbc",
        stem: "I",
        tense: "past",
        orderIndex: 2,
      }),
      makeEntry({
        id: "par_adj_goed",
        kind: "adjective",
        nameNl: "goed",
        root: null,
        stem: null,
        tense: null,
        orderIndex: 3,
      }),
      makeEntry({
        id: "par_color_oranje",
        kind: "color",
        nameNl: "oranje",
        root: null,
        stem: null,
        tense: null,
        orderIndex: 4,
      }),
      makeEntry({
        id: "par_animal_kat",
        kind: "animal",
        nameNl: "kat",
        root: null,
        stem: null,
        tense: null,
        orderIndex: 5,
      }),
    ];

    const grouped = groupParadigmsForCatalog(entries);
    expect(grouped.verbs).toHaveLength(1);
    expect(grouped.verbs[0].paradigms.map((p) => p.paradigm.tense)).toEqual(["present", "past"]);
    expect(grouped.adjectives).toHaveLength(1);
    expect(grouped.other).toHaveLength(2);

    const summaries = buildParadigmCategorySummaries(grouped);
    expect(summaries.map((s) => ({ key: s.key, count: s.count }))).toEqual([
      { key: "verbs", count: 1 },
      { key: "adjectives", count: 1 },
      { key: "other", count: 2 },
    ]);
  });

  test("resolveMissingPersons detects incomplete paradigms without false positives on 8- or 9-form verbs", () => {
    // 1-form color (oranje)
    const orange = makeEntry(
      {
        id: "par_color_oranje",
        kind: "color",
        nameNl: "oranje",
        root: null,
        stem: null,
        tense: null,
      },
      [makeForm({ person: "m", translationNl: "oranje (m.)" })]
    );
    expect(resolveMissingPersons(orange).map((m) => m.person)).toEqual(["f", "pl"]);

    // 1-form animal (kat)
    const cat = makeEntry(
      { id: "par_animal_kat", kind: "animal", nameNl: "kat", root: null, stem: null, tense: null },
      [makeForm({ person: "sg", translationNl: "kat" })]
    );
    expect(resolveMissingPersons(cat).map((m) => m.person)).toEqual(["pl"]);

    // 6-form incomplete verb (lopen)
    const lopen = makeEntry(
      {
        id: "par_mlx_i_present",
        kind: "verb",
        nameNl: "lopen",
        root: "mlx",
        stem: "I",
        tense: "present",
      },
      ["1sg_f", "2sg", "3sg_f", "1pl", "2pl", "3pl"].map((person, i) =>
        makeForm({ person, orderIndex: i + 1 })
      )
    );
    expect(resolveMissingPersons(lopen).map((m) => m.person)).toEqual(["1sg_m", "3sg_m"]);

    // Complete 8-form verb (present pattern)
    const verb8 = makeEntry(
      { id: "par_verb8", kind: "verb", tense: "present" },
      ["1sg_m", "1sg_f", "2sg", "3sg_m", "3sg_f", "1pl", "2pl", "3pl"].map((person, i) =>
        makeForm({ person, orderIndex: i + 1 })
      )
    );
    expect(resolveMissingPersons(verb8)).toEqual([]);

    // Complete 9-form verb (komen)
    const verb9 = makeEntry(
      { id: "par_verb9", kind: "verb", tense: "present" },
      ["1sg_m", "1sg_f", "2sg_m", "2sg_f", "3sg_m", "3sg_f", "1pl", "2pl", "3pl"].map((person, i) =>
        makeForm({ person, orderIndex: i + 1 })
      )
    );
    expect(resolveMissingPersons(verb9)).toEqual([]);

    // Fixed paradigm never fabricates missing rows
    const fixed6 = makeEntry(
      { id: "par_fixed_zijn", kind: "fixed", root: null, stem: null, tense: null },
      ["1sg", "2sg", "3sg", "1pl", "2pl", "3pl"].map((person, i) =>
        makeForm({ person, orderIndex: i + 1 })
      )
    );
    expect(resolveMissingPersons(fixed6)).toEqual([]);
  });

  test("selectAnchorForm picks the first form with playable audio and checks learner disclaimer", () => {
    const noAudio = makeEntry({}, [makeForm({ audioUrl: null, audioAltUrl: null })]);
    expect(selectAnchorForm(noAudio)).toBeNull();
    expect(hasLearnerReviewedForms([noAudio])).toBe(false);

    const withAudioAndLearner = makeEntry({}, [
      makeForm({ person: "1sg", suraytLat: "zwënli", origin: "learner", audioUrl: null }),
      makeForm({
        person: "3sg_f",
        suraytLat: "zwënla",
        origin: "source",
        audioUrl: "https://example.com/zwenla.mp3",
      }),
    ]);
    expect(selectAnchorForm(withAudioAndLearner)?.suraytLat).toBe("zwënla");
    expect(hasLearnerReviewedForms([withAudioAndLearner])).toBe(true);
    expect(PARADIGM_LEARNER_DISCLAIMER_NL).toContain("leerling Surayt");
  });

  test("buildLegacyParadigmGroup adapts legacy verb_conjugations rows with Dutch tense names", () => {
    const word = {
      id: "w_ozal",
      suraytLat: "ozal",
      suraytSerto: "ܐܳܙܰܠ",
      translationNl: "gaan",
      audioUrl: "https://example.com/ozal.mp3",
      audioAltUrl: null,
    } as unknown as WordRow;
    const rows = [
      {
        id: 1,
        wordId: "w_ozal",
        tense: "present",
        person: "1sg",
        suraytLat: "kozanno",
        suraytSerto: "ܟܳܐܙܰܢܢܐ",
      },
      {
        id: 2,
        wordId: "w_ozal",
        tense: "past",
        person: "1sg",
        suraytLat: "azino",
        suraytSerto: "ܐܰܙܝܢܐ",
      },
    ] as VerbConjugationRow[];

    const legacy = buildLegacyParadigmGroup(word, rows);
    expect(legacy.paradigms).toHaveLength(2);
    expect(legacy.paradigms[0].paradigm.tense).toBe("present");
    expect(legacy.paradigms[1].paradigm.tense).toBe("past");
    expect(legacy.paradigms[0].forms[0].suraytLat).toBe("kozanno");
    expect(hasLearnerReviewedForms(legacy.paradigms)).toBe(false);
  });

  test("formats Dutch person pill and short chip labels and resolves initial selected person", () => {
    expect(formatParadigmPersonPillNl("3pl")).toBe("Zij-vorm (mv.)");
    expect(formatParadigmPersonPillNl("3sg_m")).toBe("Hij-vorm");
    expect(formatParadigmPersonPillNl("1sg_m")).toBe("Ik-vorm (m.)");
    expect(formatParadigmPersonPillNl("m")).toBe("Mannelijk");
    expect(formatParadigmPersonPillNl("pl")).toBe("Meervoud");

    expect(formatParadigmPersonShortNl("3pl")).toBe("zij (mv.)");
    expect(formatParadigmPersonShortNl("3sg_m")).toBe("hij");
    expect(formatParadigmPersonShortNl("1sg_m")).toBe("ik (m.)");
    expect(formatParadigmPersonShortNl("m")).toBe("mannelijk");

    const entry = makeEntry({}, [
      makeForm({ person: "1sg", suraytLat: "a", audioUrl: null }),
      makeForm({ person: "2sg", suraytLat: "b", audioUrl: "https://example.com/b.mp3" }),
      makeForm({ person: "3sg", suraytLat: "c", audioUrl: null }),
    ]);

    expect(resolveInitialSelectedPerson(entry, "3sg", new Map())).toBe("3sg");
    expect(resolveInitialSelectedPerson(entry, "unknown", new Map([["3sg", ["s1"]]]))).toBe("3sg");
    expect(resolveInitialSelectedPerson(entry, null, new Map())).toBe("2sg");

    const silentEntry = makeEntry({}, [
      makeForm({ person: "1sg", audioUrl: null }),
      makeForm({ person: "2sg", audioUrl: null }),
    ]);
    expect(resolveInitialSelectedPerson(silentEntry, null, new Map())).toBe("1sg");
  });
});
