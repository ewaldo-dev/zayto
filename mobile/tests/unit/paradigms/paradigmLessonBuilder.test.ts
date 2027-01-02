import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../src/core/db/repositories/ParadigmRepository";
import type { ParadigmKind } from "../../../src/db/schema";
import {
  buildParadigmLessonSteps,
  splitParadigmIntoClusters,
} from "../../../src/features/paradigms/model/paradigmLessonBuilder";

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

function makeEntry(
  id: string,
  kind: ParadigmKind,
  nameNl: string,
  tense: "present" | "past" | null,
  forms: ParadigmFormEntry[]
): ParadigmEntry {
  return {
    paradigm: {
      id,
      kind,
      nameNl,
      root: kind === "verb" ? "abc" : null,
      stem: kind === "verb" ? "I" : null,
      tense,
      noteNl: null,
      orderIndex: 1,
    },
    forms,
  };
}

const VERB_8_FORMS = [
  makeForm("par_will", "1sg_m", "obacno", "ܐܳܒܰܥܢܐ", "ik (m.) wil", 1),
  makeForm("par_will", "1sg_f", "ëbcono", "ܐܷܒܥܳܢܐ", "ik (v.) wil", 2),
  makeForm("par_will", "2sg", "ëbcat", "ܐܷܒܥܰܬ", "jij wilt", 3, "audio/ebcat.mp3"),
  makeForm("par_will", "3sg_m", "obac", "ܐܳܒܰܥ", "hij wil", 4),
  makeForm("par_will", "3sg_f", "ëbco", "ܐܷܒܥܐ", "zij wil", 5),
  makeForm("par_will", "1pl", "ëbcina", "ܐܷܒܥܝܢܰܐ", "wij willen", 6),
  makeForm("par_will", "2pl", "ëbcitu", "ܐܷܒܥܝܬܘ", "jullie willen", 7, "audio/ebcitu.mp3"),
  makeForm("par_will", "3pl", "ëbci", "ܐܷܒܥܝ", "zij willen", 8),
];

const VERB_9_FORMS = [
  makeForm("par_v9", "1sg_m", "a1", "ܐܰ", "ik (m.)", 1),
  makeForm("par_v9", "1sg_f", "a2", "ܐܶ", "ik (v.)", 2),
  makeForm("par_v9", "2sg_m", "a3", "ܐܝ", "jij (m.)", 3),
  makeForm("par_v9", "2sg_f", "a4", "ܐܳ", "jij (v.)", 4),
  makeForm("par_v9", "3sg_m", "a5", "ܐܘ", "hij", 5),
  makeForm("par_v9", "3sg_f", "a6", "ܒܰ", "zij (ev.)", 6),
  makeForm("par_v9", "1pl", "a7", "ܒܶ", "wij", 7),
  makeForm("par_v9", "2pl", "a8", "ܒܝ", "jullie", 8),
  makeForm("par_v9", "3pl", "a9", "ܒܳ", "zij (mv.)", 9),
];

const ANIMAL_2_FORMS = [
  makeForm("par_animal_hond", "sg", "kalbo", "ܟܰܠܒܐ", "hond", 1),
  makeForm("par_animal_hond", "pl", "kalbe", "ܟܰܠܒܶܐ", "honden", 2),
];

const ANIMAL_CATEGORY_DISTRACTORS = [
  makeForm("par_animal_kat", "sg", "qëṭṭo", "ܩܷܛܛܐ", "kat", 1),
  makeForm("par_animal_kat", "pl", "qëṭṭe", "ܩܷܛܛܶܐ", "katten", 2),
];

const ADJ_3_FORMS = [
  makeForm("par_adj_goed", "m", "ṭawwo", "ܛܰܘܘܐ", "goed (m.)", 1),
  makeForm("par_adj_goed", "f", "ṭawto", "ܛܰܘܬܐ", "goed (v.)", 2),
  makeForm("par_adj_goed", "pl", "ṭawwe", "ܛܰܘܘܶܐ", "goed (mv.)", 3, "audio/tawwe.mp3"),
];

const ADJ_CATEGORY_DISTRACTORS = [
  makeForm("par_adj_groot", "m", "rabo", "ܪܰܒܐ", "groot (m.)", 1),
  makeForm("par_adj_groot", "f", "rabṯo", "ܪܰܒܬ݂ܐ", "groot (v.)", 2),
];

describe("splitParadigmIntoClusters", () => {
  test("keeps minimal gender pairs intact and never mixes singular with plural on 8- and 9-form verbs", () => {
    const clusters8 = splitParadigmIntoClusters(VERB_8_FORMS);
    expect(clusters8.map((c) => c.forms.map((f) => f.person))).toEqual([
      ["1sg_m", "1sg_f", "2sg"],
      ["3sg_m", "3sg_f"],
      ["1pl", "2pl", "3pl"],
    ]);

    const clusters9 = splitParadigmIntoClusters(VERB_9_FORMS);
    expect(clusters9.map((c) => c.forms.map((f) => f.person))).toEqual([
      ["1sg_m", "1sg_f", "2sg_m", "2sg_f"],
      ["3sg_m", "3sg_f"],
      ["1pl", "2pl", "3pl"],
    ]);
  });

  test("handles 5-form and >= 10-form paradigms deterministically without 1-form orphans", () => {
    const forms5 = VERB_8_FORMS.slice(0, 5);
    const clusters5 = splitParadigmIntoClusters(forms5);
    expect(clusters5.every((c) => c.forms.length >= 2 && c.forms.length <= 4)).toBe(true);
    expect(clusters5.flatMap((c) => c.forms).length).toBe(5);

    const forms10 = [
      ...VERB_9_FORMS,
      makeForm("par_v9", "extra", "a10", "ܒܘ", "extra", 10),
    ];
    const clusters10 = splitParadigmIntoClusters(forms10);
    expect(clusters10.every((c) => c.forms.length >= 2 && c.forms.length <= 4)).toBe(true);
    expect(clusters10.flatMap((c) => c.forms).length).toBe(10);
  });
});

describe("buildParadigmLessonSteps", () => {
  test("rejects incomplete paradigms", () => {
    const incomplete = makeEntry("par_inc", "adjective", "oranje", null, [ADJ_3_FORMS[0]]);
    expect(
      buildParadigmLessonSteps({
        entry: incomplete,
        categoryDistractorForms: ADJ_CATEGORY_DISTRACTORS,
        candidateSentences: [],
        silentMode: false,
        scriptMode: "dual",
        writingMuted: false,
      })
    ).toBeNull();
  });

  test("builds 8-form verb lesson with audio anchor on Overview 1, canonical order, 100% form coverage, and 2-question mixed check", () => {
    const entry = makeEntry("par_will", "verb", "willen", "present", VERB_8_FORMS);
    const plan = buildParadigmLessonSteps({
      entry,
      categoryDistractorForms: [],
      candidateSentences: [],
      silentMode: false,
      scriptMode: "dual",
      writingMuted: false,
    });
    expect(plan).not.toBeNull();
    if (!plan) return;

    const overviews = plan.steps.filter((s) => s.kind === "overview");
    const questions = plan.steps.filter((s) => s.kind === "question");
    const mixed = questions.filter((q) => q.isMixedCheck);

    // 3 overviews + 8 block questions + 2 mixed questions = 13 steps (+1 result screen = 14 screens)
    expect(overviews).toHaveLength(3);
    expect(overviews[0].audioAnchor?.person).toBe("2sg");
    // Canonical order preserved inside Overview 1 (2sg stays at index 2, NOT moved to index 0)
    expect(overviews[0].forms.map((f) => f.person)).toEqual(["1sg_m", "1sg_f", "2sg"]);

    // Every single one of the 8 forms is tested at least once
    const testedPersons = new Set(questions.map((q) => q.targetForm.person));
    expect(testedPersons.size).toBe(8);

    // Compact 2-question mixed closing check (1 recognition + 1 production, no cheat sheet)
    expect(mixed).toHaveLength(2);
    expect(mixed.map((m) => m.skill).sort()).toEqual(["production", "recognition"]);
    expect(mixed.every((m) => m.allowCheatSheet === false)).toBe(true);
  });

  test("gives 2-form animal and 3-form adjective recognition questions 4 options using category distractors", () => {
    const animalEntry = makeEntry("par_animal_hond", "animal", "hond", null, ANIMAL_2_FORMS);
    const animalPlan = buildParadigmLessonSteps({
      entry: animalEntry,
      categoryDistractorForms: ANIMAL_CATEGORY_DISTRACTORS,
      candidateSentences: [],
      silentMode: false,
      scriptMode: "dual",
      writingMuted: false,
    })!;
    const animalRec = animalPlan.steps.filter(
      (s) => s.kind === "question" && s.skill === "recognition"
    );
    expect(animalRec.length).toBeGreaterThanOrEqual(1);
    for (const q of animalRec) {
      if (q.kind === "question") {
        expect(q.options).toHaveLength(4);
      }
    }

    const adjEntry = makeEntry("par_adj_goed", "adjective", "goed", null, ADJ_3_FORMS);
    const adjPlan = buildParadigmLessonSteps({
      entry: adjEntry,
      categoryDistractorForms: ADJ_CATEGORY_DISTRACTORS,
      candidateSentences: [],
      silentMode: false,
      scriptMode: "dual",
      writingMuted: false,
    })!;
    const adjRec = adjPlan.steps.filter((s) => s.kind === "question" && s.skill === "recognition");
    expect(adjRec.length).toBeGreaterThanOrEqual(1);
    for (const q of adjRec) {
      if (q.kind === "question") {
        expect(q.options).toHaveLength(4);
      }
    }
  });

  test("never creates audio_recognize on 0-audio paradigms and falls back to latin_type in latin_only mode", () => {
    const noAudioForms = VERB_8_FORMS.map((f) => ({ ...f, audioUrl: null, wordId: null }));
    const entry = makeEntry("par_grs", "verb", "trekken", "present", noAudioForms);
    const plan = buildParadigmLessonSteps({
      entry,
      categoryDistractorForms: [],
      candidateSentences: [],
      silentMode: false,
      scriptMode: "latin_only",
      writingMuted: true,
    })!;

    const questions = plan.steps.filter((s) => s.kind === "question");
    expect(questions.some((q) => q.kind === "question" && q.questionType === "audio_recognize")).toBe(
      false
    );
    const production = questions.filter((q) => q.kind === "question" && q.skill === "production");
    expect(production.length).toBeGreaterThanOrEqual(1);
    expect(production.every((q) => q.kind === "question" && q.questionType === "latin_type")).toBe(
      true
    );
  });
});

describe("speaking steps", () => {
  const build = (silentMode: boolean) =>
    buildParadigmLessonSteps({
      entry: makeEntry("par_will", "verb", "willen", "present", VERB_8_FORMS),
      categoryDistractorForms: [],
      candidateSentences: [],
      silentMode,
      scriptMode: "both",
    })!.steps;

  test("follows every overview with one speaking step, preferring a form with audio", () => {
    const steps = build(false);
    const overviews = steps.flatMap((s, i) => (s.kind === "overview" ? [i] : []));
    expect(overviews.length).toBeGreaterThan(1);
    for (const i of overviews) {
      const overview = steps[i];
      const speak = steps[i + 1];
      if (overview.kind !== "overview" || speak.kind !== "speak") throw new Error("no speak step");
      expect(overview.forms).toContain(speak.targetForm);
      if (overview.forms.some((f) => f.audioUrl)) {
        expect(speak.targetForm.audioUrl).toBeTruthy();
      }
    }
  });

  test("has no speaking steps in silent mode", () => {
    expect(build(true).some((s) => s.kind === "speak")).toBe(false);
  });
});
