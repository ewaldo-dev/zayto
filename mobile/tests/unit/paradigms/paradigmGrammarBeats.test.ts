import type { ParadigmEntry } from "../../../src/core/db/repositories/ParadigmRepository";
import {
  buildParadigmGrammarBeats,
  splitPersonWordNl,
} from "../../../src/features/paradigms/model/paradigmGrammarBeats";

type FormTuple = [person: string, latin: string, serto: string, dutch: string];

function makeEntry(
  paradigm: Partial<ParadigmEntry["paradigm"]> & { id: string },
  forms: readonly FormTuple[]
): ParadigmEntry {
  return {
    paradigm: {
      kind: "verb",
      nameNl: "test",
      root: null,
      stem: null,
      tense: null,
      noteNl: null,
      orderIndex: 1,
      ...paradigm,
    },
    forms: forms.map(([person, suraytLat, suraytSerto, translationNl], orderIndex) => ({
      paradigmId: paradigm.id,
      person,
      suraytLat,
      suraytSerto,
      translationNl,
      origin: "source",
      wordId: null,
      orderIndex,
      audioUrl: null,
      audioAltUrl: null,
    })),
  };
}

const summary = (entry: ParadigmEntry) =>
  buildParadigmGrammarBeats(entry, entry.forms).beats.map((b) => [
    b.labelNl,
    b.latinWord,
    b.captionNl,
  ]);

const WORK_PRESENT = makeEntry({ id: "par_cwd_i_present", stem: "I", tense: "present" }, [
  ["3sg_m", "cowad", "ܥܳܘܰܕ", "hij werkt"],
  ["1sg_m", "cowadno", "ܥܳܘܰܕܢܐ", "ik (m.) werk"],
  ["3sg_f", "cawdo", "ܥܰܘܕܐ", "zij werkt"],
  ["1pl", "cawdina", "ܥܰܘܕܝܢܰܐ", "wij werken"],
]);

describe("buildParadigmGrammarBeats", () => {
  test("shows exactly the forms of the series, in practice order", () => {
    const entry = makeEntry({ id: "par_cwd_i_present", stem: "I", tense: "present" }, [
      ["1sg_m", "cowadno", "ܥܳܘܰܕܢܐ", "ik (m.) werk"],
      ["1sg_f", "cawdono", "ܥܰܘܕܳܢܐ", "ik (v.) werk"],
      ["2sg", "cawdat", "ܥܰܘܕܰܬ", "jij werkt"],
      ["3sg_m", "cowad", "ܥܳܘܰܕ", "hij werkt"],
    ]);
    const { beats } = buildParadigmGrammarBeats(entry, entry.forms.slice(0, 3));
    expect(beats.map((b) => [b.labelNl, b.latinWord, b.captionNl])).toEqual([
      ["ik (man)", "cowadno", "Begin bij ik (man). Het einde is -no."],
      ["ik (vrouw)", "cawdono", "De o wordt a, de andere a valt weg. Het einde wordt -ono."],
      ["jij", "cawdat", "Het einde wordt -at."],
    ]);
    expect(beats[1].form).toBe(entry.forms[1]);
  });

  test("explains the present tense from hij to wij without jargon", () => {
    expect(summary(WORK_PRESENT)).toEqual([
      ["hij", "cowad", "Begin bij hij."],
      ["ik (man)", "cowadno", "Erbij: -no."],
      ["zij", "cawdo", "De o wordt a, de andere a valt weg. Het einde wordt -o."],
      ["wij", "cawdina", "Het einde wordt -ina."],
    ]);
  });

  test("keeps the key of a letter that stays, so it can move, and marks what is new", () => {
    const { beats } = buildParadigmGrammarBeats(WORK_PRESENT, WORK_PRESENT.forms);
    const [hij, ik, zij] = beats;
    expect(ik.latin.slice(0, 5).map((l) => l.key)).toEqual(hij.latin.map((l) => l.key));
    expect(ik.latin.slice(5).map((l) => l.role)).toEqual(["ending", "ending"]);
    expect(zij.latin.map((l) => l.role)).toEqual(["base", "changed", "base", "base", "ending"]);
    expect(zij.serto[0].key).toBe(hij.serto[0].key);
    expect(zij.sertoWord).toBe("ܥܰܘܕܐ");
  });

  test("shows the past endings and the doubled letter", () => {
    const entry = makeEntry({ id: "par_grs1_i_past", stem: "I", tense: "past" }, [
      ["1sg", "grëšli", "ܓܪܷܫܠܝ", "ik trok"],
      ["3sg_m", "grëšle", "ܓܪܷܫܠܶܗ", "hij trok"],
      ["3pl", "grëšše", "ܓܪܷܫܫܶܗ", "zij trokken"],
    ]);
    expect(summary(entry)).toEqual([
      ["ik", "grëšli", "Begin bij ik. Het einde is -li."],
      ["hij", "grëšle", "Het einde wordt -le."],
      ["zij (meer)", "grëšše", "De š wordt dubbel. Het einde wordt -e."],
    ]);
  });

  test("compares a plural with the masculine form", () => {
    const entry = makeEntry({ id: "par_color_zwart", kind: "color" }, [
      ["m", "komo", "ܟܳܡܐ", "zwart (m.)"],
      ["f", "këmto", "ܟܷܡܬܐ", "zwart (v.)"],
      ["pl", "kome", "ܟܳܡܶܐ", "zwart (mv.)"],
    ]);
    expect(summary(entry)).toEqual([
      ["mannelijk", "komo", "Het einde is hier -o."],
      ["vrouwelijk", "këmto", "De o wordt ë. Het einde wordt -to."],
      ["meervoud", "kome", "Net als mannelijk, maar met -e aan het einde."],
    ]);
  });

  test("names the prefix of 'niet zijn' and keeps the l of acli in the word", () => {
    const notBe = makeEntry({ id: "par_fixed_niet_zijn", kind: "fixed" }, [
      ["1sg", "latno", "ܠܰܬܢܐ", "ik ben niet"],
      ["2sg", "lathat", "ܠܰܬܗܰܬ", "jij bent niet"],
    ]);
    expect(summary(notBe)).toEqual([
      ["ik", "latno", "Het begin lat- betekent: niet."],
      ["jij", "lathat", "Het einde wordt -hat."],
    ]);
    const on = makeEntry({ id: "par_fixed_op", kind: "fixed" }, [
      ["1sg", "acli", "ܐܰܥܠܝ", "op mij"],
      ["2sg_m", "aclux", "ܐܰܥܠܘܟ݂", "op jou (m.)"],
    ]);
    expect(summary(on)).toEqual([
      ["ik", "acli", "Begin bij ik. Het einde is -i."],
      ["jij (man)", "aclux", "Het einde wordt -ux."],
    ]);
  });

  test("does not invent a rule for a form that is a different word", () => {
    const cow = makeEntry({ id: "par_animal_koe", kind: "animal" }, [
      ["sg", "tërto", "ܬܷܪܬܐ", "koe"],
      ["pl", "tawroṯe", "ܬܰܘܪܳܬ݂ܶܐ", "koeien"],
    ]);
    expect(summary(cow)[1]).toEqual(["meer", "tawroṯe", "Deze vorm leer je apart."]);
  });
});

test("splitPersonWordNl isolates the Dutch person word", () => {
  expect(splitPersonWordNl("ik werk")).toEqual(["", "ik", " werk"]);
  expect(splitPersonWordNl("van mij")).toEqual(["van ", "mij", ""]);
  expect(splitPersonWordNl("zwart")).toEqual(["zwart", "", ""]);
});
