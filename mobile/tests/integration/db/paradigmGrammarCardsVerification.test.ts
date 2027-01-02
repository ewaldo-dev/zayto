import type { Database as SqlJsDatabase } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../src/core/db/repositories/ParadigmRepository";
import {
  buildErrorContrastRuleNl,
  resolveParadigmGrammarCard,
  splitStemAndEnding,
} from "../../../src/features/paradigms/model/paradigmGrammarCards";

describe("Fase 5: structural verification of grammar cards against all 323 paradigms in surayt.db", () => {
  let db: SqlJsDatabase;
  let allEntries: ParadigmEntry[] = [];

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
    allEntries = (paradigmRes[0]?.values ?? []).map((row) => ({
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
  });

  afterAll(() => {
    db?.close();
  });

  test("covers 100% of all 323 paradigms with valid metadata and zero model-word claims", () => {
    expect(allEntries).toHaveLength(323);
    for (const entry of allEntries) {
      const card = resolveParadigmGrammarCard(entry);
      expect(card.patternKey.length).toBeGreaterThan(0);
      expect(card.titleNl.length).toBeGreaterThan(0);
      expect(card.ruleSummaryNl.length).toBeGreaterThan(0);
      expect(card.endingChips.length).toBeGreaterThan(0);
      expect(card.surcofoRef.length).toBeGreaterThan(0);
      // ADR-024: no unverified "sounds like" model-word comparisons
      expect(card.ruleSummaryNl.toLowerCase()).not.toContain("klinkt zoals");
    }
  });

  test("verifies every declared requiredPrefix holds for 100% of forms in that bucket", () => {
    const violations: string[] = [];
    for (const entry of allEntries) {
      const card = resolveParadigmGrammarCard(entry);
      if (!card.requiredPrefix) continue;
      for (const form of entry.forms) {
        if (!form.suraytLat.toLowerCase().startsWith(card.requiredPrefix.toLowerCase())) {
          violations.push(
            `${entry.paradigm.id} (${card.patternKey}): ${form.suraytLat} does not start with ${card.requiredPrefix}`
          );
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("verifies splitStemAndEnding is lossless and matches actual endings across all 2257 forms", () => {
    const errors: string[] = [];
    for (const entry of allEntries) {
      const card = resolveParadigmGrammarCard(entry);
      for (const form of entry.forms) {
        const split = splitStemAndEnding(form, card.patternKey);
        if (split.stem + split.ending !== form.suraytLat) {
          errors.push(
            `${entry.paradigm.id}/${form.person}: "${split.stem}" + "${split.ending}" !== "${form.suraytLat}"`
          );
        }
        if (split.ending.length > 0 && !form.suraytLat.endsWith(split.ending)) {
          errors.push(
            `${entry.paradigm.id}/${form.person}: ending "${split.ending}" is not a suffix of "${form.suraytLat}"`
          );
        }
      }
    }
    expect(errors).toEqual([]);
  });

  test("produces truthful Dutch error contrast rules including cross-tense cases", () => {
    const willPresent = allEntries.find((e) => e.paradigm.id === "par_a1bc_i_present")!;
    const obac = willPresent.forms.find((f) => f.person === "3sg_m")!;
    const ebco = willPresent.forms.find((f) => f.person === "3sg_f")!;

    const sameTenseRule = buildErrorContrastRuleNl(obac, ebco, willPresent, null);
    expect(sameTenseRule).toContain("-o");

    const crossTenseRule = buildErrorContrastRuleNl(obac, ebco, willPresent, "past");
    expect(crossTenseRule.toLowerCase()).toContain("tijd");
  });
});
