import { SentenceRow, WordRow } from "../../../src/db/schema";
import {
  buildSentenceBuildExercise,
  evaluateSentenceBuildAnswer,
  parsePrecomputedBuildChunks,
} from "../../../src/engine/sentenceBuildBuilder";

function makeWord(id: string, suraytLat: string, suraytSerto = "ܡܰܝܶܐ", priorityTier = 1): WordRow {
  return {
    id,
    lessonId: "lesson_03_slomo",
    sourceSection: "1.3",
    suraytLat,
    suraytLatSearch: suraytLat.toLowerCase(),
    suraytSerto,
    suraytSertoUnvocalized: suraytSerto,
    rootRadicals: null,
    partOfSpeech: "noun",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: suraytLat,
    translationEn: suraytLat,
    translationDe: suraytLat,
    audioUrl: `${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    cefrLevel: "A1",
    category: "alledaags",
    priorityTier,
  };
}

function makeSentence(
  id: string,
  buildChunksJson: string | null
): Pick<SentenceRow, "id" | "buildChunksJson"> {
  return { id, buildChunksJson };
}

describe("sentenceBuildBuilder", () => {
  test("parses valid 3-7 precomputed chunks and rejects 2-chunk or >7-chunk payloads", () => {
    const twoChunks = JSON.stringify([
      { serto: "ܓ݂ܰܠܰܒܶܐ", latin: "ġalabe" },
      { serto: "ܛܰܘܘܐ", latin: "ṭawwo" },
    ]);
    expect(parsePrecomputedBuildChunks(twoChunks)).toBeNull();

    const eightChunks = JSON.stringify(
      Array.from({ length: 8 }, (_, i) => ({ serto: `ܣ${i}`, latin: `w${i}` }))
    );
    expect(parsePrecomputedBuildChunks(eightChunks)).toBeNull();

    const fourChunks = JSON.stringify([
      { serto: "ܐܘ ܓܰܒܪܝـܝܶܠ", latin: "u Gabriyel" },
      { serto: "ܣܬܶܐ", latin: "ste" },
      { serto: "ܛܰܘܘܐ", latin: "ṭawwo" },
      { serto: "ܝܐ", latin: "yo" },
    ]);
    expect(parsePrecomputedBuildChunks(fourChunks)).toHaveLength(4);
  });

  test("excludes sub-tokens inside proclitic chunks, uppercase words, parens, slashes, and tier-3 words from distractors", () => {
    const sentence = makeSentence(
      "s1",
      JSON.stringify([
        { serto: "ܟܳܐܬ݂ܶܢܐ", latin: "koṯeno" },
        { serto: "ܡܘ ܒܰܝܬܐ", latin: "mu bayto" },
        { serto: "ܗܰܪܟܶܐ", latin: "harke" },
      ])
    );

    const knownWords = [
      makeWord("w_overlap", "bayto", "ܒܰܝܬܐ", 1), // overlaps with "mu bayto" -> excluded
      makeWord("w_upper", "Saro", "ܣܰܪܐ", 1), // starts uppercase -> excluded
      makeWord("w_parens", "karyo(m.ev.)", "ܟܰܪܝܐ", 1), // has parens -> excluded
      makeWord("w_slash", "a / b", "ܐ", 1), // has slash -> excluded
      makeWord("w_tier3", "plan", "ܦܠܰܢ", 3), // tier 3 -> excluded
      makeWord("w_multi", "b šayno", "ܒܫܰܝܢܐ", 1), // multi-word -> excluded
      makeWord("w_valid1", "maye", "ܡܰܝܶܐ", 1), // clean known distractor
      makeWord("w_valid2", "laḥmo", "ܠܰܚܡܐ", 1), // clean known distractor
    ];

    const payload = buildSentenceBuildExercise(sentence, knownWords, 2);
    expect(payload).not.toBeNull();
    expect(payload!.targetChunks).toHaveLength(3);
    const distractors = payload!.bankChips.filter((c) => c.isDistractor);
    expect(distractors).toHaveLength(2);
    const distractorLats = distractors.map((d) => d.latin).sort();
    expect(distractorLats).toEqual(["laḥmo", "maye"]);
  });

  test("evaluates assembled answer by normalized text (supports repeated identical chunks)", () => {
    const sentence = makeSentence(
      "s_repeat",
      JSON.stringify([
        { serto: "ܗܶܕܝ", latin: "hedi" },
        { serto: "ܗܶܕܝ", latin: "hedi" },
        { serto: "ܟܳܘܶܢܐ", latin: "koweno" },
      ])
    );

    const payload = buildSentenceBuildExercise(sentence, [], 0)!;
    // Swapping the two identical "hedi" chips must still evaluate as correct
    const swapped = [payload.targetChunks[1], payload.targetChunks[0], payload.targetChunks[2]];
    expect(evaluateSentenceBuildAnswer(swapped, payload)).toBe(true);

    // Wrong order must fail
    const wrongOrder = [payload.targetChunks[2], payload.targetChunks[0], payload.targetChunks[1]];
    expect(evaluateSentenceBuildAnswer(wrongOrder, payload)).toBe(false);
  });

  test("regression ZAY-84 (s_u03_017bd60f28): accepts logical Surayt order and rejects reversed order", () => {
    const sentence = makeSentence(
      "s_u03_017bd60f28",
      JSON.stringify([
        { serto: "ܬܰܘܕܝ", latin: "tawdi" },
        { serto: "ܛܰܘܘܶܐ", latin: "ṭawwe" },
        { serto: "ܢܰܐ", latin: "na" },
      ])
    );

    const payload = buildSentenceBuildExercise(sentence, [], 0)!;
    const [tawdi, tawwe, na] = payload.targetChunks;

    expect(evaluateSentenceBuildAnswer([tawdi, tawwe, na], payload)).toBe(true);
    expect(evaluateSentenceBuildAnswer([na, tawwe, tawdi], payload)).toBe(false);
  });
});
