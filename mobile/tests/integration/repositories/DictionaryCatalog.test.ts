import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { WordRepository } from "../../../src/core/db/repositories";
import {
  lessons,
  lessonWords,
  paradigmForms,
  paradigms,
  sentences,
  srsCards,
  srsItemPillars,
  verbConjugations,
  words,
} from "../../../src/db/schema";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import { buildWordDetailContext } from "../../../src/features/dictionary/wordContextGraph";

describe("dictionary catalog queries (in-memory sql.js)", () => {
  test("WordRepository.getDictionaryCatalog and getCandidateExampleSentences enrich words with SRS, lessons, and examples", async () => {
    const { db } = await createTestDrizzleDb();
    const wordRepo = new WordRepository(db as any);

    db.insert(lessons)
      .values({
        id: "lesson_dict_1",
        slug: "begroetingen",
        titleNl: "Begroetingen",
        titleSuraytLat: "Šlomo",
        titleSuraytSerto: "ܫܠܳܡܳܐ",
        locationTheme: "Midyat",
        orderIndex: 1,
        coursePart: 1,
        sourceSection: "1.1",
        descriptionNl: "Eerste begroetingen",
      })
      .run();

    const w1 = {
      ...SAMPLE_WORDS[0],
      id: "w_dict_1",
      lessonId: "lesson_dict_1",
      suraytLat: "almanoyo",
      suraytLatSearch: "almanoyo",
      audioUrl: "https://example.com/1.mp3",
    };
    const w2 = {
      ...SAMPLE_WORDS[1],
      id: "w_dict_2",
      lessonId: "lesson_dict_1",
      suraytLat: "almanya",
      suraytLatSearch: "almanya",
      audioUrl: "https://example.com/2.mp3",
    };
    const w3 = {
      ...SAMPLE_WORDS[2],
      id: "w_dict_3",
      lessonId: "lesson_dict_1",
      suraytLat: "kotaw",
      suraytLatSearch: "kotaw",
      partOfSpeech: "verb",
      audioUrl: "https://example.com/3.mp3",
    };

    db.insert(words).values([w1, w2, w3]).run();

    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_dict_1", wordId: "w_dict_1", orderIndex: 1 },
        { lessonId: "lesson_dict_1", wordId: "w_dict_2", orderIndex: 2 },
        { lessonId: "lesson_dict_1", wordId: "w_dict_3", orderIndex: 3 },
      ])
      .run();

    db.insert(verbConjugations)
      .values({
        wordId: "w_dict_3",
        tense: "Presens",
        person: "1s",
        suraytLat: "koṯawno",
        suraytSerto: "ܟܳܬ݂ܰܘܢܳܐ",
      })
      .run();

    db.insert(srsCards)
      .values([
        {
          itemId: "w_dict_2",
          itemType: "word",
          status: "learning",
          repetitions: 2,
          nextReviewAt: 1_700_000_000_000,
          meaningQualified: 1,
        },
        {
          itemId: "w_dict_3",
          itemType: "word",
          status: "review",
          stability: 30,
          repetitions: 5,
          lastReviewedAt: Date.now(),
          nextReviewAt: 1_700_000_000_000,
          meaningQualified: 1,
        },
      ])
      .run();
    for (const skillPillar of ["vocabulary", "listening", "serto_reading"] as const) {
      db.insert(srsItemPillars).values({ itemId: "w_dict_3", skillPillar, passedAt: 1 }).run();
    }

    db.insert(sentences)
      .values([
        {
          id: "sent_dict_1",
          lessonId: "lesson_dict_1",
          sourceSection: "1.1",
          suraytLat: "U almanoyo towo yo.",
          suraytSerto: "ܐܽܘ ܐܰܠܡܳܢܳܝܳܐ ܛܳܒܳܐ ܝܳܐ.",
          suraytSertoUnvocalized: "ܐܘ ܐܠܡܢܝܐ ܛܒܐ ܝܐ",
          translationNl: "Het Duits is goed.",
          translationEn: "German is good.",
          translationDe: "Deutsch ist gut.",
          category: "dialoog",
          audioUrl: "https://example.com/s1.mp3",
          wordTokensJson: "[]",
        },
        {
          id: "sent_dict_heading",
          lessonId: "lesson_dict_1",
          sourceSection: "1.0",
          suraytLat: "Almanoyo bu Swed",
          suraytSerto: "ܐܰܠܡܳܢܳܝܳܐ ܒܽܘ ܣܘܶܕ",
          suraytSertoUnvocalized: "ܐܠܡܢܝܐ ܒܘ ܣܘܕ",
          translationNl: "",
          translationEn: "",
          translationDe: "",
          category: "titel",
          audioUrl: "https://example.com/s0.mp3",
          wordTokensJson: "[]",
        },
      ])
      .run();

    const catalog = wordRepo.getDictionaryCatalog();
    expect(catalog).toHaveLength(3);

    const byId = new Map(catalog.map((c) => [c.word.id, c]));
    expect(byId.get("w_dict_1")?.learningState).toBe("new");
    expect(byId.get("w_dict_1")?.lessonOrderIndex).toBe(1);
    expect(byId.get("w_dict_2")?.learningState).toBe("learning");
    expect(byId.get("w_dict_3")?.learningState).toBe("mastered");
    expect(byId.get("w_dict_3")?.hasConjugations).toBe(true);

    // Direct match returns only translated multi-word sentence, never the blank-translation heading
    const detail = buildWordDetailContext(w1, catalog, wordRepo.getCandidateExampleSentences(w1));
    expect(detail.exampleSentences.map((s) => s.id)).toEqual(["sent_dict_1"]);
    expect(detail.relatedWords.map((r) => r.word.id)).toContain("w_dict_2");
    expect(detail.relatedWords.map((r) => r.word.id)).not.toContain("w_dict_1");
    expect(detail.relatedWords.map((r) => r.word.id)).not.toContain("w_dict_3");

    // Word in the same lesson with no matching sentence must NOT fall back to unrelated lesson sentences
    const noMatchDetail = buildWordDetailContext(
      w2,
      catalog,
      wordRepo.getCandidateExampleSentences(w2)
    );
    expect(noMatchDetail.exampleSentences).toEqual([]);
  });

  test("WordRepository.getDictionaryCatalog badges words by path lesson_words links, not by words.lesson_id", async () => {
    const { db } = await createTestDrizzleDb();
    const wordRepo = new WordRepository(db as any);

    db.insert(lessons)
      .values([
        {
          id: "lesson_01_olafbeth-1",
          slug: "olafbeth-1",
          titleNl: "Bijzondere klanken",
          titleSuraytLat: "Olafbeth 1",
          titleSuraytSerto: "ܐܳܠܰܦܒܶܝܬ",
          locationTheme: "Tur Abdin",
          orderIndex: 98,
          coursePart: 0,
          sourceSection: "1.1",
          descriptionNl: "Geparkeerd alfabet-hoofdstuk",
        },
        {
          id: "lesson_17_mazlo-l-turabdin",
          slug: "mazlo-l-turabdin",
          titleNl: "Reis naar Tur Abdin",
          titleSuraytLat: "Mazlo l Turabdin",
          titleSuraytSerto: "ܡܰܙܠܳܐ ܠܛܽܘܪܰܒܕܝܢ",
          locationTheme: "Tur Abdin",
          orderIndex: 35,
          coursePart: 2,
          sourceSection: "2.1",
          descriptionNl: "Padles",
        },
      ])
      .run();

    const shared = {
      ...SAMPLE_WORDS[0],
      id: "w_shared",
      lessonId: "lesson_01_olafbeth-1",
      suraytLat: "dayro",
      suraytLatSearch: "dayro",
      audioUrl: "https://example.com/shared.mp3",
    };
    const parkedOnly = {
      ...SAMPLE_WORDS[1],
      id: "w_parked_only",
      lessonId: "lesson_01_olafbeth-1",
      suraytLat: "talgo",
      suraytLatSearch: "talgo",
      audioUrl: "https://example.com/parked.mp3",
    };

    db.insert(words).values([shared, parkedOnly]).run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_01_olafbeth-1", wordId: "w_shared", orderIndex: 1 },
        { lessonId: "lesson_17_mazlo-l-turabdin", wordId: "w_shared", orderIndex: 2 },
        { lessonId: "lesson_01_olafbeth-1", wordId: "w_parked_only", orderIndex: 3 },
      ])
      .run();

    const catalog = wordRepo.getDictionaryCatalog();
    const byId = new Map(catalog.map((c) => [c.word.id, c]));

    // Parked primary lesson_id must not hide the real path chapter badge
    expect(byId.get("w_shared")?.lessons.map((l) => l.lessonId)).toEqual([
      "lesson_17_mazlo-l-turabdin",
    ]);
    expect(byId.get("w_shared")?.lessonOrderIndex).toBe(35);
    expect(byId.get("w_shared")?.lessonTitleNl).toBe("Reis naar Tur Abdin");

    // Words that only belong to a parked chapter stay in the dictionary without a chapter badge
    expect(byId.get("w_parked_only")?.lessons).toEqual([]);
    expect(byId.get("w_parked_only")?.lessonOrderIndex).toBeNull();
    expect(byId.get("w_parked_only")?.lessonTitleNl).toBeNull();
  });

  test("WordRepository.getDictionaryCatalog includes silent words (R11) and distinguishes hasParadigms from verb hasConjugations", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const wordRepo = new WordRepository(db as any);

      db.insert(words)
        .values([
          {
            ...SAMPLE_WORDS[0],
            id: "w_silent",
            suraytLat: "Suryoyo",
            suraytLatSearch: "suryoyo",
            partOfSpeech: "noun",
            audioUrl: null,
            audioAltUrl: null,
          },
          {
            ...SAMPLE_WORDS[1],
            id: "w_color_white",
            suraytLat: "ḥeworo",
            suraytLatSearch: "heworo",
            partOfSpeech: "adjective",
            audioUrl: "https://example.com/white.mp3",
          },
          {
            ...SAMPLE_WORDS[2],
            id: "w_verb_paradigm",
            suraytLat: "abici",
            suraytLatSearch: "abici",
            partOfSpeech: "verb",
            audioUrl: "https://example.com/abici.mp3",
          },
          {
            ...SAMPLE_WORDS[0],
            id: "w_verb_legacy_only",
            suraytLat: "ozal",
            suraytLatSearch: "ozal",
            partOfSpeech: "verb",
            audioUrl: "https://example.com/ozal.mp3",
          },
        ])
        .run();

      db.insert(paradigms)
        .values([
          {
            id: "par_color_wit",
            kind: "color",
            nameNl: "wit",
            root: null,
            stem: null,
            tense: null,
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
        ])
        .run();

      db.insert(paradigmForms)
        .values([
          {
            paradigmId: "par_color_wit",
            person: "m",
            suraytLat: "ḥeworo",
            suraytSerto: "ܚܶܘܳܪܐ",
            translationNl: "wit (m.)",
            origin: "source",
            wordId: "w_color_white",
            orderIndex: 1,
          },
          {
            paradigmId: "par_a1bc_i_past",
            person: "3pl",
            suraytLat: "abici",
            suraytSerto: "ܐܰܒܝܥܝ",
            translationNl: "zij wilden",
            origin: "source",
            wordId: "w_verb_paradigm",
            orderIndex: 1,
          },
        ])
        .run();

      db.insert(verbConjugations)
        .values({
          wordId: "w_verb_legacy_only",
          tense: "present",
          person: "3sg_m",
          suraytLat: "kozal",
          suraytSerto: "ܟܳܐܙܰܠ",
        })
        .run();

      const catalog = wordRepo.getDictionaryCatalog();
      const byId = new Map(catalog.map((c) => [c.word.id, c]));

      // R11: silent word appears in catalog
      expect(byId.has("w_silent")).toBe(true);
      expect(byId.get("w_silent")?.hasParadigms).toBe(false);
      expect(byId.get("w_silent")?.hasConjugations).toBe(false);

      // Non-verb paradigm sets hasParadigms without mislabeling as verb hasConjugations
      expect(byId.get("w_color_white")?.hasParadigms).toBe(true);
      expect(byId.get("w_color_white")?.hasConjugations).toBe(false);

      // Verb paradigm sets both hasParadigms and hasConjugations
      expect(byId.get("w_verb_paradigm")?.hasParadigms).toBe(true);
      expect(byId.get("w_verb_paradigm")?.hasConjugations).toBe(true);

      // Per-word union fallback: legacy verb_conjugations still sets hasConjugations
      expect(byId.get("w_verb_legacy_only")?.hasConjugations).toBe(true);
      expect(byId.get("w_verb_legacy_only")?.hasParadigms).toBe(false);
    } finally {
      sqlDb.close();
    }
  });
});
