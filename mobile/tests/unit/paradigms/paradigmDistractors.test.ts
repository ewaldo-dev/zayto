import type { ParadigmFormEntry } from "../../../src/core/db/repositories/ParadigmRepository";
import { SYRIAC_RIGHT_JOIN_ONLY, splitSertoGraphemes } from "../../../src/engine/suraytLinguistics";
import {
  buildParadigmRecognitionOptions,
  collectCategoryForms,
  pickExtraDistractorTiles,
} from "../../../src/features/paradigms/model/paradigmDistractors";

const ZWJ = "\u200D";

function makeForm(
  paradigmId: string,
  person: string,
  suraytLat: string,
  suraytSerto: string,
  translationNl: string,
  orderIndex = 1
): ParadigmFormEntry {
  return {
    paradigmId,
    person,
    suraytLat,
    suraytSerto,
    translationNl,
    origin: "source",
    wordId: null,
    orderIndex,
    audioUrl: null,
    audioAltUrl: null,
  };
}

/** A fixed sequence, so a shuffle gives the same result on every run. */
function seededRng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const DOG = [
  makeForm("dog", "sg", "kalbo", "ܟܰܠܒܐ", "hond", 1),
  makeForm("dog", "pl", "kalbe", "ܟܰܠܒܶܐ", "honden", 2),
];
const ANIMALS = Array.from({ length: 40 }, (_, i) =>
  makeForm(`animal_${i}`, "sg", `dier${String.fromCharCode(97 + (i % 26))}${i}`, "ܒܓ", `dier ${i}`)
);
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe("recognition options", () => {
  test("draws from the whole category and moves the right answer", () => {
    const seenIds = new Set<string>();
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const options = buildParadigmRecognitionOptions(DOG[0], DOG, ANIMALS, [], seededRng(seed));
      expect(options).toHaveLength(4);
      expect(options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(options.map((o) => o.id)).toContain("dog_pl");
      options.forEach((o) => seenIds.add(o.id));
      positions.add(options.findIndex((o) => o.isCorrect));
    }
    expect(seenIds.has("animal_39_sg")).toBe(true);
    expect(seenIds.size).toBeGreaterThan(30);
    expect([...positions].sort()).toEqual([0, 1, 2, 3]);
  });

  test("never offers a second option with the same form or the same translation", () => {
    const target = makeForm("pron", "2sg", "hat", "ܗܰܬ", "jij");
    const category = [
      makeForm("copula", "2sg", "hat", "ܗܰܬ", "jij bent"),
      makeForm("bare", "2sg", "ḥat", "ܚܰܬ", "iets anders"),
      makeForm("same", "2sg", "anders", "ܒ", "Jij"),
      ...ANIMALS,
    ];
    for (const seed of SEEDS) {
      const ids = buildParadigmRecognitionOptions(
        target,
        [target],
        category,
        [],
        seededRng(seed)
      ).map((o) => o.id);
      expect(ids).toHaveLength(4);
      for (const id of ["copula_2sg", "bare_2sg", "same_2sg"]) expect(ids).not.toContain(id);
    }
  });

  test("leaves the category out when the paradigm itself has enough forms", () => {
    const verb = ["ik", "jij", "hij", "wij", "zij"].map((nl, i) =>
      makeForm("verb", nl, `vorm${nl}`, "ܒ", nl, i)
    );
    for (const seed of SEEDS) {
      const options = buildParadigmRecognitionOptions(verb[0], verb, ANIMALS, [], seededRng(seed));
      expect(options.every((o) => o.id.startsWith("verb_"))).toBe(true);
    }
  });

  test("the category holds every other paradigm of the same kind", () => {
    const entry = (id: string, kind: string, forms: ParadigmFormEntry[]) =>
      ({ paradigm: { id, kind }, forms }) as any;
    const dog = entry("dog", "animal", DOG);
    const others = ANIMALS.map((form) => entry(form.paradigmId, "animal", [form]));
    const all = [
      dog,
      ...others,
      entry("big", "adjective", [makeForm("big", "m", "rabo", "ܪ", "groot")]),
    ];
    expect(collectCategoryForms(dog, all)).toEqual(ANIMALS);
  });
});

describe("extra Serto tiles", () => {
  const strip = (tile: string) => tile.split(ZWJ).join("");
  const sizes = (tiles: string[]) => tiles.map((t) => splitSertoGraphemes(strip(t)).length);

  test("are single letters beside single letters, and groups beside groups", () => {
    const short = makeForm("v", "3sg_m", "obac", "ܐܳܒܰܥ", "hij wil");
    const long = [
      makeForm("v", "1sg_m", "obacno", "ܐܳܒܰܥܢܐ", "ik wil"),
      makeForm("v", "1pl", "ebcina", "ܐܷܒܥܝܢܰܐ", "wij willen"),
    ];
    for (const seed of SEEDS) {
      const forShort = pickExtraDistractorTiles(short, [short, ...long], seededRng(seed));
      expect(sizes(forShort)).toEqual([1, 1]);
      const forLong = pickExtraDistractorTiles(long[0], [short, ...long], seededRng(seed));
      expect(forLong).toHaveLength(2);
      expect(sizes(forLong).every((size) => size >= 2)).toBe(true);
    }
  });

  test("join like the real tiles: never to the left after a letter that cannot", () => {
    const forms = [
      makeForm("v", "a", "a", "ܟܰܠܒܐ", "a"),
      makeForm("v", "b", "b", "ܒܪܕܘ", "b"),
      makeForm("v", "c", "c", "ܣܙܬܡ", "c"),
    ];
    let joined = 0;
    for (const seed of SEEDS) {
      for (const tile of pickExtraDistractorTiles(forms[0], forms, seededRng(seed))) {
        if (tile.includes(ZWJ)) joined += 1;
        const letters = splitSertoGraphemes(strip(tile));
        const last = letters[letters.length - 1].codePointAt(0) ?? 0;
        if (SYRIAC_RIGHT_JOIN_ONLY.has(last)) expect(tile.endsWith(ZWJ)).toBe(false);
      }
    }
    expect(joined).toBeGreaterThan(0);
  });
});
