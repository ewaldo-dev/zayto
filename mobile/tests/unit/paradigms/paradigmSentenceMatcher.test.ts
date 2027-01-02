import type { ParadigmEntry } from "../../../src/core/db/repositories/ParadigmRepository";
import type { SentenceRow } from "../../../src/db/schema";
import {
  matchParadigmExampleSentences,
  splitParadigmSentenceHighlight,
} from "../../../src/features/paradigms/model/paradigmSentenceMatcher";

function makeSentence(
  id: string,
  suraytLat: string,
  suraytSerto: string,
  translationNl: string
): SentenceRow {
  return {
    id,
    lessonId: null,
    sourceSection: "1.1",
    suraytLat,
    suraytSerto,
    suraytSertoUnvocalized: suraytSerto,
    translationNl,
    translationEn: "",
    translationDe: "",
    category: "dialoog",
    audioUrl: `https://example.com/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    wordTokensJson: "[]",
    sentenceKind: "conversation",
    audioBytes: null,
    buildChunksJson: null,
    sourceOrder: 0,
  };
}

describe("paradigmSentenceMatcher", () => {
  const sentences: SentenceRow[] = [
    makeSentence(
      "s_abec",
      "Inaqla d aṯi l Berlin abëc d maqlab i sohduṯayḏe.",
      "ܐܝܢܰܩܠܰܐ ܕܐܰܬ݂ܝ ܠܒܶܪܠܝܢ ܐܰܒܷܥ ܕܡܰܩܠܰܒ ܐܝ ܣܳܗܕܘܬ݂ܰܝܕ݂ܶܗ.",
      "Toen hij naar Berlijn kwam, wilde hij zijn rijbewijs laten erkennen."
    ),
    makeSentence(
      "s_obac",
      "Bu smartphone kibe ḥa mëjġal cam man d obac.",
      "ܒܘ ܣܡܰܐܪܬܦܳܢ ܟܝܒܶܗ ܚܰܐ ܡܷܔܓ݂ܰܠ ܥܰܡ ܡܰܢ ܕܐܳܒܰܥ.",
      "Met de smartphone kun je praten met wie je maar wilt."
    ),
    makeSentence(
      "s_kobac",
      "‘E, d howe hawxa kobac d ëzzux lu taxtor,’ mërli le.",
      "ܐܶܗ، ܕܗܳܘܶܐ ܗܰܘܟ݂ܰܐ ܟܳܐܒܰܥ ܕܐܷܙܙܘܟ݂ ܠܘ ܬܰܟ݂ܬܳܪ، ܡܷܪܠܝ ܠܶܗ.",
      "Ja, als het zo is moet je naar de dokter, zei ik tegen hem."
    ),
    makeSentence(
      "s_komtalfan",
      "U Aday komtalfan lu aḥuno w komar le:",
      "ܐܘ ܐܰܕܰܝ ܟܳܡܬܰܠܦܰܢ ܠܘ ܐܰܚܘܢܐ ܘܟܳܡܰܪ ܠܶܗ:",
      "Aday belt zijn broer en zegt tegen hem:"
    ),
    makeSentence(
      "s_wayne",
      "Hani wayne?",
      "ܗܰܢܝ ܘܰܝܢܶܗ؟",
      "Waren zij het?"
    ),
    makeSentence(
      "s_hathe_false",
      "Haṯe iqarṯo Suryayto yo.",
      "ܗܰܬ݂ܶܐ ܐܝܩܰܪܬ݂ܐ ܣܘܪܝܰܝܬܐ ܝܐ.",
      "Dit is een Suryoyo familie."
    ),
    makeSentence(
      "s_shawco_false",
      "Bi šabṯo kit šawco yawme.",
      "ܒܝ ܫܰܒܬ݂ܐ ܟܝܬ ܫܰܘܥܐ ܝܰܘܡܶܐ.",
      "In de week zijn er zeven dagen."
    ),
  ];

  test("preserves Surayt diacritics (NFC) so hate/hate and sawco/shawco never false-match", () => {
    const nieuw: ParadigmEntry = {
      paradigm: {
        id: "par_adjective_nieuw",
        kind: "adjective",
        nameNl: "nieuw",
        root: null,
        stem: null,
        tense: null,
        noteNl: null,
        orderIndex: 1,
      },
      forms: [
        {
          paradigmId: "par_adjective_nieuw",
          person: "pl",
          suraytLat: "ḥaṯe",
          suraytSerto: "ܚܰܬ݂ܶܐ",
          translationNl: "nieuw (mv.)",
          origin: "source",
          wordId: null,
          orderIndex: 1,
          audioUrl: null,
          audioAltUrl: null,
        },
      ],
    };

    const sawco: ParadigmEntry = {
      paradigm: {
        id: "par_swc_i_present",
        kind: "verb",
        nameNl: "vol raken",
        root: "swc",
        stem: "I",
        tense: "present",
        noteNl: null,
        orderIndex: 2,
      },
      forms: [
        {
          paradigmId: "par_swc_i_present",
          person: "3sg_f",
          suraytLat: "sawco",
          suraytSerto: "ܣܰܘܥܐ",
          translationNl: "zij raakt vol",
          origin: "source",
          wordId: null,
          orderIndex: 1,
          audioUrl: null,
          audioAltUrl: null,
        },
      ],
    };

    expect(matchParadigmExampleSentences(nieuw, sentences).examples).toEqual([]);
    expect(matchParadigmExampleSentences(sawco, sentences).examples).toEqual([]);
  });

  test("matches abec, wayne, and present-tense ko-/k- prefixes (obac/kobac, mtalfan/komtalfan)", () => {
    const willenPast: ParadigmEntry = {
      paradigm: {
        id: "par_a1bc_i_past",
        kind: "verb",
        nameNl: "willen",
        root: "ʾbc",
        stem: "I",
        tense: "past",
        noteNl: null,
        orderIndex: 1,
      },
      forms: [
        {
          paradigmId: "par_a1bc_i_past",
          person: "3sg_m",
          suraytLat: "abëc",
          suraytSerto: "ܐܰܒܷܥ",
          translationNl: "hij wilde",
          origin: "source",
          wordId: null,
          orderIndex: 1,
          audioUrl: null,
          audioAltUrl: null,
        },
      ],
    };
    const pastResult = matchParadigmExampleSentences(willenPast, sentences);
    expect(pastResult.examples.map((e) => e.sentence.id)).toEqual(["s_abec"]);
    expect(pastResult.sentenceIdsByPerson.get("3sg_m")).toEqual(["s_abec"]);

    const willenPresent: ParadigmEntry = {
      paradigm: {
        id: "par_a1bc_i_present",
        kind: "verb",
        nameNl: "willen",
        root: "ʾbc",
        stem: "I",
        tense: "present",
        noteNl: null,
        orderIndex: 2,
      },
      forms: [
        {
          paradigmId: "par_a1bc_i_present",
          person: "3sg_m",
          suraytLat: "obac",
          suraytSerto: "ܐܳܒܰܥ",
          translationNl: "hij wil",
          origin: "source",
          wordId: null,
          orderIndex: 1,
          audioUrl: null,
          audioAltUrl: null,
        },
      ],
    };
    const presentResult = matchParadigmExampleSentences(willenPresent, sentences);
    expect(presentResult.examples.map((e) => e.sentence.id)).toEqual(["s_obac", "s_kobac"]);

    const bellenPresent: ParadigmEntry = {
      paradigm: {
        id: "par_tlfn_present",
        kind: "verb",
        nameNl: "bellen",
        root: "tlfn",
        stem: null,
        tense: "present",
        noteNl: null,
        orderIndex: 3,
      },
      forms: [
        {
          paradigmId: "par_tlfn_present",
          person: "3sg_m",
          suraytLat: "mtalfan",
          suraytSerto: "ܡܬܰܠܦܰܢ",
          translationNl: "hij belt",
          origin: "learner",
          wordId: null,
          orderIndex: 1,
          audioUrl: null,
          audioAltUrl: null,
        },
      ],
    };
    const bellenResult = matchParadigmExampleSentences(bellenPresent, sentences);
    expect(bellenResult.examples.map((e) => e.sentence.id)).toEqual(["s_komtalfan"]);

    const wasFixed: ParadigmEntry = {
      paradigm: {
        id: "par_fixed_was",
        kind: "fixed",
        nameNl: "was, waren",
        root: null,
        stem: null,
        tense: null,
        noteNl: null,
        orderIndex: 4,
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
    };
    expect(matchParadigmExampleSentences(wasFixed, sentences).examples.map((e) => e.sentence.id)).toEqual([
      "s_wayne",
    ]);
  });

  test("highlights matched Latin and Serto tokens including ko-/k- prefixes", () => {
    const latSegs = splitParadigmSentenceHighlight(
      "U Aday komtalfan lu aḥuno.",
      ["mtalfan"],
      "latin",
      true
    );
    expect(latSegs.find((s) => s.highlighted)?.text).toBe("komtalfan");

    const sertoSegs = splitParadigmSentenceHighlight(
      "ܐܘ ܐܰܕܰܝ ܟܳܡܬܰܠܦܰܢ ܠܘ ܐܰܚܘܢܐ.",
      ["ܡܬܰܠܦܰܢ"],
      "serto",
      true
    );
    expect(sertoSegs.find((s) => s.highlighted)?.text).toBe("ܟܳܡܬܰܠܦܰܢ");
  });

  test("preserves k-stem koko- matches and filters schule via hasValidDutchTranslation", () => {
    const kStemEntry: ParadigmEntry = {
      paradigm: {
        id: "par_krx_i_present",
        kind: "verb",
        nameNl: "zoeken, rondlopen",
        root: "krx",
        stem: "I",
        tense: "present",
        noteNl: null,
        orderIndex: 5,
      },
      forms: [
        {
          paradigmId: "par_krx_i_present",
          person: "3sg_f",
          suraytLat: "kurxo",
          suraytSerto: "ܟܘܪܟ݂ܐ",
          translationNl: "zij zoekt",
          origin: "source",
          wordId: null,
          orderIndex: 1,
          audioUrl: null,
          audioAltUrl: null,
        },
      ],
    };

    const candidateSentences: SentenceRow[] = [
      {
        id: "s_kokurxo",
        lessonId: null,
        sourceSection: "1.1",
        suraytLat: "Hiya kokurxo b Qamišlo.",
        suraytSerto: "ܗܝܰܐ ܟܳܟܘܪܟ݂ܐ ܒܩܰܡܝܫܠܐ.",
        suraytSertoUnvocalized: "ܗܝܐ ܟܟܘܪܟܐ ܒܩܡܝܫܠܐ",
        translationNl: "Zij loopt rond in Qamišlo.",
        translationEn: "",
        translationDe: "",
        category: "dialoog",
        audioUrl: "https://example.com/kokurxo.mp3",
        audioAltUrl: null,
        audioVerified: 1,
        audioLocal: null,
        audioBytes: 0,
        wordTokensJson: "[]",
        buildChunksJson: null,
        sentenceKind: "conversation",
        sourceOrder: 0,
      },
      {
        id: "s_schule",
        lessonId: null,
        sourceSection: "1.1",
        suraytLat: "Hiya kokurxo.",
        suraytSerto: "",
        suraytSertoUnvocalized: "",
        translationNl: "Schule",
        translationEn: "",
        translationDe: "",
        category: "dialoog",
        audioUrl: "https://example.com/schule.mp3",
        audioAltUrl: null,
        audioVerified: 1,
        audioLocal: null,
        audioBytes: 0,
        wordTokensJson: "[]",
        buildChunksJson: null,
        sentenceKind: "conversation",
        sourceOrder: 1,
      },
    ];

    const first = matchParadigmExampleSentences(kStemEntry, candidateSentences);
    expect(first.examples.map((e) => e.sentence.id)).toEqual(["s_kokurxo"]);

    // Second call with the same cached array hits the WeakMap inverted index
    const second = matchParadigmExampleSentences(kStemEntry, candidateSentences);
    expect(second.examples.map((e) => e.sentence.id)).toEqual(["s_kokurxo"]);
  });
});
