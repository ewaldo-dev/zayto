import type { ParadigmGroup } from "../../../src/core/db/repositories/ParadigmRepository";
import {
  buildParadigmSearchIndex,
  MIN_PARADIGM_SEARCH_CHARS,
  searchParadigmGroups,
} from "../../../src/features/paradigms/model/paradigmSearch";

const SAMPLE_GROUPS: ParadigmGroup[] = [
  {
    id: "verb_zwn_I",
    initialParadigmId: "par_zwn_i_present",
    paradigms: [
      {
        paradigm: {
          id: "par_zwn_i_present",
          kind: "verb",
          nameNl: "kopen",
          root: "zwn",
          stem: "I",
          tense: "present",
          noteNl: null,
          orderIndex: 1,
        },
        forms: [
          {
            paradigmId: "par_zwn_i_present",
            person: "3sg_m",
            suraytLat: "zowan",
            suraytSerto: "ܙܳܘܰܢ",
            translationNl: "hij koopt",
            origin: "learner",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
      {
        paradigm: {
          id: "par_zwn_i_past",
          kind: "verb",
          nameNl: "kopen",
          root: "zwn",
          stem: "I",
          tense: "past",
          noteNl: null,
          orderIndex: 2,
        },
        forms: [
          {
            paradigmId: "par_zwn_i_past",
            person: "1sg",
            suraytLat: "zwënli",
            suraytSerto: "ܙܘܷܢܠܝ",
            translationNl: "ik kocht",
            origin: "learner",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
          {
            paradigmId: "par_zwn_i_past",
            person: "3sg_f",
            suraytLat: "zwënla",
            suraytSerto: "ܙܘܷܢܠܰܗ",
            translationNl: "zij kocht",
            origin: "source",
            wordId: "w_zwenla",
            orderIndex: 2,
            audioUrl: "https://example.com/zwenla.mp3",
            audioAltUrl: null,
          },
        ],
      },
    ],
  },
  {
    id: "par_fixed_was",
    initialParadigmId: "par_fixed_was",
    paradigms: [
      {
        paradigm: {
          id: "par_fixed_was",
          kind: "fixed",
          nameNl: "was, waren",
          root: null,
          stem: null,
          tense: null,
          noteNl: null,
          orderIndex: 3,
        },
        forms: [
          {
            paradigmId: "par_fixed_was",
            person: "3pl",
            suraytLat: "wayne",
            suraytSerto: "ܘܰܝܢܶܗ",
            translationNl: "zij waren",
            origin: "source",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
    ],
  },
];

describe("paradigmSearch", () => {
  const index = buildParadigmSearchIndex(SAMPLE_GROUPS);

  test("ignores queries shorter than MIN_PARADIGM_SEARCH_CHARS when enforceMinLength is true", () => {
    expect(MIN_PARADIGM_SEARCH_CHARS).toBe(2);
    expect(searchParadigmGroups(index, "z", { enforceMinLength: true })).toEqual([]);
    expect(searchParadigmGroups(index, "z", { enforceMinLength: false }).length).toBeGreaterThan(0);
  });

  test("matches Latin without diacritics and selects the matching tense as initialParadigmId", () => {
    const hits = searchParadigmGroups(index, "zwenli");
    expect(hits).toHaveLength(1);
    expect(hits[0].group.id).toBe("verb_zwn_I");
    expect(hits[0].matchedParadigmId).toBe("par_zwn_i_past");
    expect(hits[0].group.initialPerson).toBe("1sg");
    expect(hits[0].matchedForm?.suraytLat).toBe("zwënli");
  });

  test("matches vocalized and unvocalized Serto forms", () => {
    expect(searchParadigmGroups(index, "ܙܘܢܠܝ")[0]?.matchedForm?.suraytLat).toBe("zwënli");
    expect(searchParadigmGroups(index, "ܙܘܷܢܠܝ")[0]?.matchedForm?.suraytLat).toBe("zwënli");
  });

  test("matches Dutch translations, paradigm names, and paradigms with 0 linked word_ids", () => {
    expect(searchParadigmGroups(index, "ik kocht")[0]?.group.id).toBe("verb_zwn_I");
    expect(searchParadigmGroups(index, "kopen")[0]?.group.id).toBe("verb_zwn_I");
    expect(searchParadigmGroups(index, "wayne")[0]?.group.id).toBe("par_fixed_was");
  });

  test("deduplicates multiple matching forms within the same paradigm group", () => {
    const hits = searchParadigmGroups(index, "zwen");
    expect(hits).toHaveLength(1);
    expect(hits[0].group.id).toBe("verb_zwn_I");
  });

  test("matches ze/zij Dutch variants and 1-char Dutch typos like 'hij koopt' / 'hij koop'", () => {
    const zeHit = searchParadigmGroups(index, "ze kocht");
    expect(zeHit[0]?.group.id).toBe("verb_zwn_I");
    expect(zeHit[0]?.matchedForm?.person).toBe("3sg_f");
    expect(zeHit[0]?.group.initialPerson).toBe("3sg_f");

    const typoHit = searchParadigmGroups(index, "hij koop");
    expect(typoHit[0]?.group.id).toBe("verb_zwn_I");
    expect(typoHit[0]?.matchedForm?.person).toBe("3sg_m");

    // 1-char typo on paradigm nameNl ("kopn" -> "kopen")
    const nameTypoHit = searchParadigmGroups(index, "kopn");
    expect(nameTypoHit[0]?.group.id).toBe("verb_zwn_I");
    expect(nameTypoHit[0]?.matchedForm).toBeNull();
  });
});
