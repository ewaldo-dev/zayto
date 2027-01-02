import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../src/core/db/repositories/ParadigmRepository";
import type { ParadigmFormProgressRow } from "../../../src/db/schema";
import {
  buildParadigmSrsQuestions,
  selectFormsForSrsTurn,
} from "../../../src/features/paradigms/model/paradigmSrsSelector";

function makeForm(
  paradigmId: string,
  person: string,
  suraytLat: string,
  suraytSerto: string,
  translationNl: string,
  orderIndex: number,
  audioUrl: string | null = null
): ParadigmFormEntry {
  return {
    paradigmId,
    person,
    suraytLat,
    suraytSerto,
    translationNl,
    origin: "source",
    wordId: audioUrl ? `w_${person}` : null,
    orderIndex,
    audioUrl,
    audioAltUrl: null,
  };
}

const VERB_FORMS = [
  makeForm("par_will", "1sg_m", "obacno", "ܐܳܒܰܥܢܐ", "ik (m.) wil", 1),
  makeForm("par_will", "1sg_f", "ëbcono", "ܐܷܒܥܳܢܐ", "ik (v.) wil", 2),
  makeForm("par_will", "2sg", "ëbcat", "ܐܷܒܥܰܬ", "jij wilt", 3, "audio/ebcat.mp3"),
  makeForm("par_will", "3sg_m", "obac", "ܐܳܒܰܥ", "hij wil", 4),
  makeForm("par_will", "3sg_f", "ëbco", "ܐܷܒܥܐ", "zij wil", 5),
  makeForm("par_will", "1pl", "ëbcina", "ܐܷܒܥܝܢܰܐ", "wij willen", 6),
  makeForm("par_will", "2pl", "ëbcitu", "ܐܷܒܥܝܬܘ", "jullie willen", 7),
  makeForm("par_will", "3pl", "ëbci", "ܐܷܒܥܝ", "zij willen", 8),
];

const PAST_SIBLING: ParadigmEntry = {
  paradigm: {
    id: "par_will_past",
    kind: "verb",
    nameNl: "willen",
    root: "abc",
    stem: "I",
    tense: "past",
    noteNl: null,
    orderIndex: 2,
  },
  forms: [
    makeForm("par_will_past", "3sg_m", "abëc", "ܐܰܒܷܥ", "hij wilde", 4),
    makeForm("par_will_past", "3sg_f", "abico", "ܐܰܒܝܥܐ", "zij wilde", 5),
  ],
};

const ANIMAL_2_FORMS = [
  makeForm("par_animal_hond", "sg", "kalbo", "ܟܰܠܒܐ", "hond", 1),
  makeForm("par_animal_hond", "pl", "kalbe", "ܟܰܠܒܶܐ", "honden", 2),
];

const ANIMAL_CAT = [
  makeForm("par_animal_kat", "sg", "qëṭṭo", "ܩܷܛܛܐ", "kat", 1),
  makeForm("par_animal_kat", "pl", "qëṭṭe", "ܩܷܛܛܶܐ", "katten", 2),
];

describe("selectFormsForSrsTurn", () => {
  test("returns both forms for 2-form paradigms and prioritizes missed then oldest on >=4-form paradigms", () => {
    expect(selectFormsForSrsTurn(ANIMAL_2_FORMS, []).map((f) => f.person)).toEqual(["sg", "pl"]);

    const progress: ParadigmFormProgressRow[] = [
      {
        paradigmId: "par_will",
        person: "1sg_m",
        attempts: 2,
        correctCount: 2,
        lastIsCorrect: 1,
        lastPracticedAt: 500,
      },
      {
        paradigmId: "par_will",
        person: "3sg_f",
        attempts: 2,
        correctCount: 1,
        lastIsCorrect: 0,
        lastPracticedAt: 900,
      },
      {
        paradigmId: "par_will",
        person: "2sg",
        attempts: 1,
        correctCount: 1,
        lastIsCorrect: 1,
        lastPracticedAt: 100,
      },
    ];
    const picked = selectFormsForSrsTurn(VERB_FORMS, progress);
    expect(picked).toHaveLength(3);
    // Missed form (3sg_f) comes first, then never-practiced forms (lastPracticedAt = null -> 0)
    expect(picked[0].person).toBe("3sg_f");
  });
});

describe("buildParadigmSrsQuestions", () => {
  test("builds 2 questions (1 recognition with 4 options + 1 production) for 2-form animals, with allowCheatSheet=false", () => {
    const entry: ParadigmEntry = {
      paradigm: {
        id: "par_animal_hond",
        kind: "animal",
        nameNl: "hond",
        root: null,
        stem: null,
        tense: null,
        noteNl: null,
        orderIndex: 1,
      },
      forms: ANIMAL_2_FORMS,
    };
    const questions = buildParadigmSrsQuestions({
      entry,
      selectedForms: ANIMAL_2_FORMS,
      formProgress: [],
      repetitions: 0,
      categoryDistractorForms: ANIMAL_CAT,
      siblingEntry: null,
      silentMode: false,
      scriptMode: "dual",
    });
    expect(questions).toHaveLength(2);
    expect(questions[0].skill).toBe("recognition");
    expect(questions[0].options).toHaveLength(4);
    expect(questions[1].skill).toBe("production");
    expect(questions.every((q) => q.allowCheatSheet === false)).toBe(true);
  });

  test("includes 1 cross-tense distractor when siblingEntry is active and uses latin_type in latin_only mode", () => {
    const entry: ParadigmEntry = {
      paradigm: {
        id: "par_will",
        kind: "verb",
        nameNl: "willen",
        root: "abc",
        stem: "I",
        tense: "present",
        noteNl: null,
        orderIndex: 1,
      },
      forms: VERB_FORMS,
    };
    const questions = buildParadigmSrsQuestions({
      entry,
      selectedForms: [VERB_FORMS[3], VERB_FORMS[4], VERB_FORMS[5]],
      formProgress: [],
      repetitions: 0,
      categoryDistractorForms: [],
      siblingEntry: PAST_SIBLING,
      silentMode: true,
      scriptMode: "latin_only",
    });
    expect(questions).toHaveLength(3);
    const rec = questions.find((q) => q.skill === "recognition")!;
    expect(rec.options.some((o) => o.id.startsWith("par_will_past_"))).toBe(true);
    const prod = questions.filter((q) => q.skill === "production");
    expect(prod.length).toBeGreaterThanOrEqual(1);
    expect(prod.every((q) => q.questionType === "latin_type")).toBe(true);
  });
});

describe("recognised or produced", () => {
  const entry = { paradigm: PAST_SIBLING.paradigm, forms: VERB_FORMS } as ParadigmEntry;
  const row = (person: string, lastIsCorrect: number): ParadigmFormProgressRow => ({
    paradigmId: "par_will",
    person,
    attempts: 1,
    correctCount: lastIsCorrect,
    lastIsCorrect,
    lastPracticedAt: 1,
  });
  const roles = (persons: string[], missed: string[], repetitions: number) =>
    buildParadigmSrsQuestions({
      entry,
      selectedForms: persons.map((p) => VERB_FORMS.find((f) => f.person === p)!),
      formProgress: persons.map((p) => row(p, missed.includes(p) ? 0 : 1)),
      repetitions,
      categoryDistractorForms: [],
      siblingEntry: null,
      silentMode: false,
      scriptMode: "dual",
    }).map((q) => `${q.skill}:${q.targetForm.person}`);

  test("a missed form is produced, and the recognised form rotates over the others", () => {
    const persons = ["3sg_f", "1sg_m", "2sg"];
    expect(roles(persons, ["3sg_f"], 0)).toEqual([
      "recognition:1sg_m",
      "production:3sg_f",
      "production:2sg",
    ]);
    expect(roles(persons, ["3sg_f"], 1)[0]).toBe("recognition:2sg");
    expect(roles(persons, ["3sg_f"], 2)[0]).toBe("recognition:1sg_m");
  });

  test("with every form missed, the recognised form still rotates", () => {
    const persons = ["1sg_m", "3sg_m"];
    const first = [0, 1].map((repetitions) => roles(persons, persons, repetitions)[0]);
    expect(first).toEqual(["recognition:1sg_m", "recognition:3sg_m"]);
  });
});
