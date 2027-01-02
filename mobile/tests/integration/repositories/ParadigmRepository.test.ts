import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { ParadigmRepository } from "../../../src/core/db/repositories";
import { paradigmForms, paradigms, sentences, words } from "../../../src/db/schema";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

describe("ParadigmRepository (in-memory sql.js)", () => {
  test("reports hasParadigms false when empty and true once populated", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ParadigmRepository(db as any);
      expect(repo.hasParadigms()).toBe(false);

      db.insert(paradigms)
        .values({
          id: "par_color_wit",
          kind: "color",
          nameNl: "wit",
          root: null,
          stem: null,
          tense: null,
          noteNl: null,
          orderIndex: 1,
        })
        .run();

      expect(repo.hasParadigms()).toBe(true);
    } finally {
      sqlDb.close();
    }
  });

  test("loads paradigms in orderIndex order with joined word audio metadata", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ParadigmRepository(db as any);
      db.insert(words)
        .values({
          ...SAMPLE_WORDS[0],
          id: "w_abici",
          suraytLat: "abici",
          suraytLatSearch: "abici",
          audioUrl: "https://example.com/abici.mp3",
          audioAltUrl: "https://example.com/abici_alt.mp3",
        })
        .run();

      db.insert(paradigms)
        .values([
          {
            id: "par_b",
            kind: "color",
            nameNl: "oranje",
            root: null,
            stem: null,
            tense: null,
            noteNl: null,
            orderIndex: 2,
          },
          {
            id: "par_a",
            kind: "verb",
            nameNl: "willen",
            root: "ʾbc",
            stem: "I",
            tense: "past",
            noteNl: null,
            orderIndex: 1,
          },
        ])
        .run();

      db.insert(paradigmForms)
        .values([
          {
            paradigmId: "par_a",
            person: "3sg_m",
            suraytLat: "abëc",
            suraytSerto: "ܐܰܒܷܥ",
            translationNl: "hij wilde",
            origin: "source",
            wordId: null,
            orderIndex: 1,
          },
          {
            paradigmId: "par_a",
            person: "3pl",
            suraytLat: "abici",
            suraytSerto: "ܐܰܒܝܥܝ",
            translationNl: "zij wilden",
            origin: "source",
            wordId: "w_abici",
            orderIndex: 2,
          },
          {
            paradigmId: "par_b",
            person: "m",
            suraytLat: "burtuqoli",
            suraytSerto: "ܒܘܪܬܘܩܳܠܝ",
            translationNl: "oranje",
            origin: "learner",
            wordId: null,
            orderIndex: 1,
          },
        ])
        .run();

      const all = repo.getAllParadigmsWithForms();
      expect(all.map((p) => p.paradigm.id)).toEqual(["par_a", "par_b"]);
      expect(all[0].forms).toEqual([
        expect.objectContaining({
          person: "3sg_m",
          suraytLat: "abëc",
          wordId: null,
          audioUrl: null,
          audioAltUrl: null,
        }),
        expect.objectContaining({
          person: "3pl",
          suraytLat: "abici",
          wordId: "w_abici",
          audioUrl: "https://example.com/abici.mp3",
          audioAltUrl: "https://example.com/abici_alt.mp3",
        }),
      ]);
    } finally {
      sqlDb.close();
    }
  });

  test("getParadigmGroupByWordId groups sibling verb tenses by (root, stem) and sets initialParadigmId", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ParadigmRepository(db as any);
      db.insert(words)
        .values({
          ...SAMPLE_WORDS[0],
          id: "w_abici",
          suraytLat: "abici",
          suraytLatSearch: "abici",
          audioUrl: "https://example.com/abici.mp3",
        })
        .run();

      db.insert(paradigms)
        .values([
          {
            id: "par_a1bc_i_present",
            kind: "verb",
            nameNl: "willen",
            root: "ʾbc",
            stem: "I",
            tense: "present",
            noteNl: null,
            orderIndex: 1,
          },
          {
            id: "par_a1bc_i_past",
            kind: "verb",
            nameNl: "willen",
            root: "ʾbc",
            stem: "I",
            tense: "past",
            noteNl: null,
            orderIndex: 2,
          },
          {
            id: "par_fixed_was",
            kind: "fixed",
            nameNl: "was, waren",
            root: null,
            stem: null,
            tense: null,
            noteNl: null,
            orderIndex: 3,
          },
        ])
        .run();

      db.insert(paradigmForms)
        .values([
          {
            paradigmId: "par_a1bc_i_present",
            person: "3sg_m",
            suraytLat: "obac",
            suraytSerto: "ܐܳܒܰܥ",
            translationNl: "hij wil",
            origin: "source",
            wordId: null,
            orderIndex: 1,
          },
          {
            paradigmId: "par_a1bc_i_past",
            person: "3pl",
            suraytLat: "abici",
            suraytSerto: "ܐܰܒܝܥܝ",
            translationNl: "zij wilden",
            origin: "source",
            wordId: "w_abici",
            orderIndex: 1,
          },
          {
            paradigmId: "par_fixed_was",
            person: "3pl",
            suraytLat: "wayne",
            suraytSerto: "ܘܰܝܢܶܗ",
            translationNl: "zij waren",
            origin: "source",
            wordId: null,
            orderIndex: 1,
          },
        ])
        .run();

      const groupByWord = repo.getParadigmGroupByWordId("w_abici");
      expect(groupByWord).not.toBeNull();
      expect(groupByWord?.initialParadigmId).toBe("par_a1bc_i_past");
      expect(groupByWord?.initialPerson).toBe("3pl");
      expect(groupByWord?.paradigms.map((p) => p.paradigm.id)).toEqual([
        "par_a1bc_i_present",
        "par_a1bc_i_past",
      ]);

      expect(repo.getParadigmGroupByWordId("w_unknown")).toBeNull();

      // Lookup of a single form for standalone writing practice
      expect(repo.getParadigmForm("par_a1bc_i_past", "3pl")).toEqual(
        expect.objectContaining({
          paradigmId: "par_a1bc_i_past",
          person: "3pl",
          suraytLat: "abici",
          wordId: "w_abici",
          audioUrl: "https://example.com/abici.mp3",
        })
      );
      expect(repo.getParadigmForm("par_fixed_was", "3pl")).toEqual(
        expect.objectContaining({
          paradigmId: "par_fixed_was",
          person: "3pl",
          suraytLat: "wayne",
          wordId: null,
          audioUrl: null,
        })
      );
      expect(repo.getParadigmForm("par_unknown", "1sg")).toBeNull();

      // Also resolves paradigms without any linked word_id
      const groupById = repo.getParadigmGroupById("par_fixed_was");
      expect(groupById?.initialParadigmId).toBe("par_fixed_was");
      expect(groupById?.paradigms).toHaveLength(1);
      expect(groupById?.paradigms[0].forms[0].suraytLat).toBe("wayne");
    } finally {
      sqlDb.close();
    }
  });

  test("getTranslatedAudioSentences filters invalid rows and binds cache to the active DB instance", async () => {
    const first = await createTestDrizzleDb();
    const second = await createTestDrizzleDb();
    try {
      const insertSentence = (
        db: typeof first.db,
        id: string,
        translationNl: string,
        audioUrl: string | null,
        audioAltUrl: string | null = null
      ) => {
        db.insert(sentences)
          .values({
            id,
            lessonId: null,
            sourceSection: "1.1",
            suraytLat: "Hani wayne?",
            suraytSerto: "ܗܰܢܝ ܘܰܝܢܶܗ؟",
            suraytSertoUnvocalized: "ܗܢܝ ܘܝܢܗ",
            translationNl,
            translationEn: "Were they?",
            translationDe: "Waren sie?",
            category: "dialoog",
            audioUrl,
            audioAltUrl,
            wordTokensJson: "[]",
          })
          .run();
      };

      insertSentence(first.db, "s_ok_primary", "Waren zij het?", "https://example.com/1.mp3");
      insertSentence(first.db, "s_ok_alt", "Zij waren er.", null, "https://example.com/2.mp3");
      insertSentence(first.db, "s_no_audio", "Geen geluid.", null, null);
      insertSentence(first.db, "s_blank_nl", "   ", "https://example.com/3.mp3");

      const repo1 = new ParadigmRepository(first.db as any);
      const firstResult = repo1.getTranslatedAudioSentences();
      expect(firstResult.map((s) => s.id)).toEqual(["s_ok_alt", "s_ok_primary"]);
      // Same DB instance returns cached array reference
      expect(repo1.getTranslatedAudioSentences()).toBe(firstResult);

      // clearCache invalidates both paradigm and sentence caches
      const firstParadigms = repo1.getAllParadigmsWithForms();
      expect(repo1.getAllParadigmsWithForms()).toBe(firstParadigms);
      repo1.clearCache();
      expect(repo1.getTranslatedAudioSentences()).not.toBe(firstResult);
      expect(repo1.getAllParadigmsWithForms()).not.toBe(firstParadigms);

      // Switching the underlying DB instance invalidates the cache
      insertSentence(second.db, "s_second_db", "Tweede database.", "https://example.com/5.mp3");
      let activeDb: any = first.db;
      class SwitchableParadigmRepo extends ParadigmRepository {
        protected override get db() {
          return activeDb;
        }
      }
      const switchable = new SwitchableParadigmRepo();
      expect(switchable.getTranslatedAudioSentences().map((s) => s.id)).toEqual([
        "s_ok_alt",
        "s_ok_primary",
      ]);

      activeDb = second.db;
      expect(switchable.getTranslatedAudioSentences().map((s) => s.id)).toEqual(["s_second_db"]);
    } finally {
      first.sqlDb.close();
      second.sqlDb.close();
    }
  });
});
