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
import { buildParadigmGrammarBeats } from "../../../src/features/paradigms/model/paradigmGrammarBeats";
import {
  buildParadigmLessonSteps,
  splitParadigmIntoClusters,
} from "../../../src/features/paradigms/model/paradigmLessonBuilder";
import { resolveMissingPersons } from "../../../src/features/paradigms/model/paradigmModel";
import {
  MAX_SERIES_SENTENCE_WORDS,
  splitParadigmSentenceHighlight,
} from "../../../src/features/paradigms/model/paradigmSentenceMatcher";
import type { SentenceRow } from "../../../src/db/schema";
import { splitSertoGraphemes } from "../../../src/engine/suraytLinguistics";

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

  test("animates every series of every complete paradigm with exactly the stored forms", () => {
    const errors: string[] = [];
    const complete = allEntries.filter(
      (entry) => entry.forms.length >= 2 && resolveMissingPersons(entry).length === 0
    );
    expect(complete.length).toBeGreaterThanOrEqual(320);

    for (const entry of complete) {
      const id = entry.paradigm.id;
      const series = splitParadigmIntoClusters(entry.forms).map((cluster) => cluster.forms);
      const plans = series.map((forms) => buildParadigmGrammarBeats(entry, forms));
      const introNl = plans[0].introNl;
      const beats = plans.flatMap((plan) => plan.beats);
      if (beats.map((b) => b.key).join() !== entry.forms.map((f) => f.person).join()) {
        errors.push(`${id}: the steps are not the forms of the lesson`);
      }

      for (const beat of beats) {
        const latin = beat.latin.map((letter) => letter.text).join("");
        const serto = beat.serto.map((letter) => letter.text.replace(/\u200D/g, "")).join("");
        if (latin !== beat.latinWord || serto !== beat.sertoWord) {
          errors.push(`${id}/${beat.key}: letters do not spell the word`);
        }
        const storedSerto = splitSertoGraphemes(beat.form.suraytSerto).join("");
        if (latin !== beat.form.suraytLat || serto !== storedSerto) {
          errors.push(`${id}/${beat.key}: ${latin} ${serto} is not the stored form`);
        }
        for (const letters of [beat.latin, beat.serto]) {
          if (new Set(letters.map((l) => l.key)).size !== letters.length) {
            errors.push(`${id}/${beat.key}: duplicate letter keys`);
          }
        }
      }
      for (const line of [introNl, ...beats.map((beat) => beat.captionNl)]) {
        if (line.length > 80) errors.push(`${id}: too long: ${line}`);
        if (/\bstam\b|overgankelijk|\b[mv]\.(?!$)/i.test(line)) errors.push(`${id}: jargon: ${line}`);
      }
    }
    expect(errors).toEqual([]);
  });

  test("lets every sentence step color a form of its own series", () => {
    const rows = db.exec(
      "SELECT id, surayt_lat, surayt_serto, translation_nl, audio_url, audio_alt_url FROM sentences"
    )[0].values;
    const candidateSentences = rows.map(
      ([id, suraytLat, suraytSerto, translationNl, audioUrl, audioAltUrl]) =>
        ({ id, suraytLat, suraytSerto, translationNl, audioUrl, audioAltUrl }) as SentenceRow
    );
    const errors: string[] = [];
    let sentenceCount = 0;

    for (const entry of allEntries) {
      const plan = buildParadigmLessonSteps({
        entry,
        categoryDistractorForms: [],
        candidateSentences,
        silentMode: false,
        scriptMode: "both",
        writingMuted: false,
      });
      const steps = plan?.steps ?? [];
      const used = new Set<string>();
      steps.forEach((step, index) => {
        if (step.kind !== "sentence") return;
        sentenceCount += 1;
        const id = `${entry.paradigm.id}/${step.stepKey}`;
        const series = steps[index - 1];
        const persons = series.kind === "grammar" ? series.beats.map((beat) => beat.key) : [];
        if (!step.matchedForms.every((form) => persons.includes(form.person))) {
          errors.push(`${id}: form of another series`);
        }
        if (used.has(step.sentence.id)) errors.push(`${id}: sentence used twice`);
        used.add(step.sentence.id);
        const isColored = splitParadigmSentenceHighlight(
          step.sentence.suraytLat,
          step.matchedForms.map((form) => form.suraytLat),
          "latin",
          entry.paradigm.tense === "present"
        ).some((segment) => segment.highlighted);
        if (!isColored) errors.push(`${id}: no form in color: ${step.sentence.suraytLat}`);
        if (step.sentence.suraytLat.trim().split(/\s+/).length > MAX_SERIES_SENTENCE_WORDS + 3) {
          errors.push(`${id}: too long`);
        }
      });
    }
    expect(errors).toEqual([]);
    expect(sentenceCount).toBeGreaterThan(200);
  });
});
