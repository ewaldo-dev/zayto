import type { Database as SqlJsDatabase } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../src/core/db/repositories/ParadigmRepository";
import { resolveMissingPersons } from "../../../src/features/paradigms/model/paradigmModel";
import {
  evaluateParadigmSertoTiles,
  evaluateParadigmTyping,
  normalizeParadigmTypingInput,
} from "../../../src/features/paradigms/model/paradigmTypingEvaluator";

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

const BUY_PAST_FORMS: ParadigmFormEntry[] = [
  makeForm("par_zwn_i_past", "1sg", "zwënli", "ܙܘܷܢܠܝ", "ik kocht", 1),
  makeForm("par_zwn_i_past", "2sg_m", "zwënlux", "ܙܘܷܢܠܘܟ݂", "jij (m.) kocht", 2),
  makeForm("par_zwn_i_past", "2sg_f", "zwënlax", "ܙܘܷܢܠܰܟ݂", "jij (v.) kocht", 3),
  makeForm("par_zwn_i_past", "3sg_m", "zwënle", "ܙܘܷܢܠܶܗ", "hij kocht", 4),
  makeForm("par_zwn_i_past", "3sg_f", "zwënla", "ܙܘܷܢܠܰܗ", "zij kocht", 5),
  makeForm("par_zwn_i_past", "1pl", "zwënlan", "ܙܘܷܢܠܰܢ", "wij kochten", 6),
  makeForm("par_zwn_i_past", "2pl", "zwënxu", "ܙܘܷܢܟ݂ܘ", "jullie kochten", 7),
  makeForm("par_zwn_i_past", "3pl", "zwënne", "ܙܘܷܢܢܶܗ", "zij kochten", 8),
];

const WILL_PRESENT_FORMS: ParadigmFormEntry[] = [
  makeForm("par_a1bc_i_present", "3sg_m", "obac", "ܐܳܒܰܥ", "hij wil", 4),
  makeForm("par_a1bc_i_present", "3sg_f", "ëbco", "ܐܷܒܥܐ", "zij wil", 5),
];

const WILL_PAST_FORMS: ParadigmFormEntry[] = [
  makeForm("par_a1bc_i_past", "3sg_m", "abëc", "ܐܰܒܷܥ", "hij wilde", 4),
  makeForm("par_a1bc_i_past", "3sg_f", "abico", "ܐܰܒܝܥܐ", "zij wilde", 5),
];

describe("evaluateParadigmTyping", () => {
  test("accepts exact NFC input and diacritic-tolerant input when unambiguous", () => {
    const target = BUY_PAST_FORMS[4]; // zwënla
    expect(evaluateParadigmTyping("zwënla", target, BUY_PAST_FORMS)).toMatchObject({
      verdict: "exact",
      isCorrect: true,
      matchedOtherForm: null,
      matchedOtherTense: null,
    });
    expect(evaluateParadigmTyping("zwenla", target, BUY_PAST_FORMS)).toMatchObject({
      verdict: "exact",
      isCorrect: true,
      matchedOtherForm: null,
    });
  });

  test("rejects another person in the same paradigm even at edit distance 1 (zwënle for zwënla)", () => {
    const target = BUY_PAST_FORMS[4]; // zwënla (zij kocht)
    const result = evaluateParadigmTyping("zwënle", target, BUY_PAST_FORMS);
    expect(result.isCorrect).toBe(false);
    expect(result.verdict).toBe("wrong_person");
    expect(result.matchedOtherForm?.person).toBe("3sg_m");
    expect(result.matchedOtherTense).toBeNull();
  });

  test("diagnoses cross-tense wrong person with matchedOtherTense", () => {
    const target = WILL_PRESENT_FORMS[0]; // obac (hij wil)
    const result = evaluateParadigmTyping("abëc", target, WILL_PRESENT_FORMS, {
      siblingTense: "past",
      siblingForms: WILL_PAST_FORMS,
    });
    expect(result.isCorrect).toBe(false);
    expect(result.verdict).toBe("wrong_person");
    expect(result.matchedOtherForm?.person).toBe("3sg_m");
    expect(result.matchedOtherTense).toBe("past");
  });

  test("keeps identical cross-tense forms (hwy_I: hawyono) exact on target", () => {
    const target = makeForm("par_hwy_i_present", "1sg_f", "hawyono", "ܗܰܘܝܳܢܐ", "ik (v.) word", 2);
    const sibling = makeForm("par_hwy_i_past", "1sg_f", "hawyono", "ܗܰܘܝܳܢܐ", "ik (v.) werd", 2);
    const result = evaluateParadigmTyping("hawyono", target, [target], {
      siblingTense: "past",
      siblingForms: [sibling],
    });
    expect(result).toMatchObject({
      verdict: "exact",
      isCorrect: true,
      matchedOtherForm: null,
      matchedOtherTense: null,
    });
  });

  test("rejects bare ASCII when two distinct forms in the same paradigm collide after normalization", () => {
    const formA = makeForm("par_synth", "3sg_m", "ḥaṯe", "ܚܰܬ݂ܶܐ", "vorm A", 1);
    const formB = makeForm("par_synth", "3sg_f", "haṯe", "ܗܰܬ݂ܶܐ", "vorm B", 2);
    // Exact NFC with diacritic still passes
    expect(evaluateParadigmTyping("ḥaṯe", formA, [formA, formB])).toMatchObject({
      verdict: "exact",
      isCorrect: true,
    });
    // Bare ASCII collides between both forms and must NOT be accepted as exact
    const bare = evaluateParadigmTyping("hate", formA, [formA, formB]);
    expect(bare.isCorrect).toBe(false);
    expect(bare.verdict).toBe("wrong_spelling");
  });

  test("allows 1-char typo (almost) on >= 4 char words only when no sibling form conflicts", () => {
    const target = BUY_PAST_FORMS[5]; // zwënlan (7 chars)
    const result = evaluateParadigmTyping("zwenlbn", target, BUY_PAST_FORMS);
    expect(result).toMatchObject({
      verdict: "almost",
      isCorrect: true,
      matchedOtherForm: null,
    });
  });

  const PULL = makeForm("par_grs", "3sg_m", "grëšše", "ܓܪܷܫܫܶܗ", "hij trok", 1);
  const PULL_FEM = makeForm("par_grs", "3sg_f", "grëšša", "ܓܪܷܫܫܰܗ", "zij trok", 2);

  test.each(["greshshe", "gresshe", "greshse", "grešshe"])(
    "accepts %s as right, and still shows the official spelling",
    (typed) => {
      expect(evaluateParadigmTyping(typed, PULL, [PULL, PULL_FEM])).toMatchObject({
        verdict: "almost",
        isCorrect: true,
        expectedDisplay: "grëšše",
      });
    }
  );

  test("takes each letter on its own: sh for š beside a bare t for ṯ", () => {
    const target = makeForm("par_x", "a", "šoṯe", "ܫܳܬ݂ܶܐ", "x");
    for (const typed of ["shote", "sothe", "shothe"]) {
      expect(evaluateParadigmTyping(typed, target, [target]).isCorrect).toBe(true);
    }
    expect(evaluateParadigmTyping("sote", target, [target]).verdict).toBe("exact");
  });

  test("reads ch as č only, never as c with h", () => {
    const withCh = makeForm("par_x", "a", "čoko", "ܟ", "x");
    const withAyin = makeForm("par_y", "a", "cokolo", "ܥ", "y");
    expect(evaluateParadigmTyping("choko", withCh, [withCh]).isCorrect).toBe(true);
    expect(evaluateParadigmTyping("chokkolo", withAyin, [withAyin]).isCorrect).toBe(false);
  });

  test("recognises another person in the same digraph spelling", () => {
    expect(evaluateParadigmTyping("greshsha", PULL, [PULL, PULL_FEM])).toMatchObject({
      verdict: "wrong_person",
      isCorrect: false,
      matchedOtherForm: PULL_FEM,
    });
  });

  test("returns wrong_spelling for unrecognized garbled input", () => {
    const target = BUY_PAST_FORMS[0];
    const result = evaluateParadigmTyping("blabla", target, BUY_PAST_FORMS);
    expect(result).toMatchObject({
      verdict: "wrong_spelling",
      isCorrect: false,
      matchedOtherForm: null,
      matchedOtherTense: null,
    });
  });
});

describe("evaluateParadigmSertoTiles", () => {
  test("accepts exact Serto match and diagnoses wrong_person vs wrong_spelling", () => {
    const target = WILL_PRESENT_FORMS[1]; // ëbco (ܐܷܒܥܐ)
    expect(evaluateParadigmSertoTiles("ܐܷܒܥܐ", target, WILL_PRESENT_FORMS)).toMatchObject({
      verdict: "exact",
      isCorrect: true,
      matchedOtherForm: null,
    });

    const wrongPerson = evaluateParadigmSertoTiles("ܐܳܒܰܥ", target, WILL_PRESENT_FORMS);
    expect(wrongPerson).toMatchObject({
      verdict: "wrong_person",
      isCorrect: false,
      matchedOtherTense: null,
    });
    expect(wrongPerson.matchedOtherForm?.person).toBe("3sg_m");

    const wrongTense = evaluateParadigmSertoTiles("ܐܰܒܝܥܐ", target, WILL_PRESENT_FORMS, {
      siblingTense: "past",
      siblingForms: WILL_PAST_FORMS,
    });
    expect(wrongTense).toMatchObject({
      verdict: "wrong_person",
      isCorrect: false,
      matchedOtherTense: "past",
    });

    const garbled = evaluateParadigmSertoTiles("ܒܓܕ", target, WILL_PRESENT_FORMS);
    expect(garbled).toMatchObject({
      verdict: "wrong_spelling",
      isCorrect: false,
      matchedOtherForm: null,
    });
  });
});

describe("bulk verification across all 320 complete paradigms in surayt.db", () => {
  let db: SqlJsDatabase;
  let completeEntries: ParadigmEntry[] = [];

  beforeAll(async () => {
    db = await openBundledDbCopy();
    const paradigmRes = db.exec(
      "SELECT id, kind, name_nl, root, stem, tense, note_nl, order_index FROM paradigms ORDER BY order_index"
    );
    const formRes = db.exec(
      "SELECT paradigm_id, person, surayt_lat, surayt_serto, translation_nl, origin, word_id, order_index FROM paradigm_forms ORDER BY paradigm_id, order_index"
    );
    const formsByPid = new Map<string, ParadigmFormEntry[]>();
    for (const row of formRes[0]?.values ?? []) {
      const pid = String(row[0]);
      const list = formsByPid.get(pid) ?? [];
      list.push({
        paradigmId: pid,
        person: String(row[1]),
        suraytLat: String(row[2]),
        suraytSerto: String(row[3]),
        translationNl: String(row[4]),
        origin: row[5] === "learner" ? "learner" : "source",
        wordId: row[6] ? String(row[6]) : null,
        orderIndex: Number(row[7]),
        audioUrl: null,
        audioAltUrl: null,
      });
      formsByPid.set(pid, list);
    }
    const allEntries: ParadigmEntry[] = (paradigmRes[0]?.values ?? []).map((row) => ({
      paradigm: {
        id: String(row[0]),
        kind: String(row[1]) as ParadigmEntry["paradigm"]["kind"],
        nameNl: String(row[2]),
        root: row[3] ? String(row[3]) : null,
        stem: row[4] ? String(row[4]) : null,
        tense: row[5] ? (String(row[5]) as "present" | "past") : null,
        noteNl: row[6] ? String(row[6]) : null,
        orderIndex: Number(row[7]),
      },
      forms: formsByPid.get(String(row[0])) ?? [],
    }));
    completeEntries = allEntries.filter((e) => resolveMissingPersons(e).length === 0);
  });

  afterAll(() => {
    db?.close();
  });

  test("has zero bare-ASCII diacritic collisions within any complete paradigm", () => {
    expect(completeEntries.length).toBeGreaterThanOrEqual(320);
    const collisions: string[] = [];
    for (const entry of completeEntries) {
      const seen = new Map<string, ParadigmFormEntry>();
      for (const form of entry.forms) {
        const norm = normalizeParadigmTypingInput(form.suraytLat);
        const prev = seen.get(norm);
        if (prev && prev.suraytLat !== form.suraytLat) {
          collisions.push(`${entry.paradigm.id}: ${prev.suraytLat} vs ${form.suraytLat}`);
        }
        seen.set(norm, form);
      }
    }
    expect(collisions).toEqual([]);
  });

  const withDigraphs = (latin: string) =>
    [..."šžčġḏṯ"].reduce(
      (text, letter, i) => text.split(letter).join(["sh", "zh", "ch", "gh", "dh", "th"][i]),
      latin.normalize("NFC").toLowerCase()
    );

  test("accepts every form in digraph spelling, but never for another form", () => {
    const wrong: string[] = [];
    for (const { forms } of completeEntries) {
      for (const target of forms) {
        const typed = withDigraphs(target.suraytLat);
        if (!evaluateParadigmTyping(typed, target, forms).isCorrect) wrong.push(typed);
        for (const other of forms) {
          if (other.suraytLat.toLowerCase() === target.suraytLat.toLowerCase()) continue;
          if (evaluateParadigmTyping(typed, other, forms).isCorrect) {
            wrong.push(`${typed} for ${other.suraytLat}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  test("never accepts any other form in the same paradigm as correct", () => {
    const falsePositives: string[] = [];
    for (const entry of completeEntries) {
      for (const target of entry.forms) {
        for (const other of entry.forms) {
          if (other.person === target.person) continue;
          if (other.suraytLat.trim().toLowerCase() === target.suraytLat.trim().toLowerCase()) {
            continue;
          }
          const res = evaluateParadigmTyping(other.suraytLat, target, entry.forms);
          if (res.isCorrect) {
            falsePositives.push(
              `${entry.paradigm.id}: typed ${other.suraytLat} (${other.person}) for ${target.suraytLat} (${target.person}) -> ${res.verdict}`
            );
          }
        }
      }
    }
    expect(falsePositives).toEqual([]);
  });
});
