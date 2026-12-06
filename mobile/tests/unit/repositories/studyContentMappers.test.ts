import {
  mapCultureRow,
  mapExerciseRow,
  mapGrammarRow,
  mapReadingRow,
  safeJsonParse,
} from "../../../src/core/db/repositories/studyContentMappers";
import type {
  CultureNoteRow,
  GrammarSectionRow,
  LessonExerciseRow,
  ReadingTextRow,
} from "../../../src/db/schema";

describe("studyContentMappers", () => {
  test("safeJsonParse returns fallback on malformed JSON", () => {
    expect(safeJsonParse("{not-json", { ok: false })).toEqual({ ok: false });
    expect(safeJsonParse('{"ok":true}', { ok: false })).toEqual({ ok: true });
  });

  test("mapGrammarRow normalizes subSections, ordered items, and table spans", () => {
    const row: GrammarSectionRow = {
      id: "gram_4_1",
      lessonId: null,
      sourceSection: "4.1",
      orderIndex: 1,
      titleNl: "Lidwoorden",
      titleSuraytLat: "Surcofo",
      titleSuraytSerto: "ܣܘܪܥܳܦܐ",
      summaryNl: "Samenvatting",
      blocksJson: JSON.stringify({
        paragraphs: ["Top intro"],
        tables: [
          [[{ text: "u", audios: ["https://example.com/a.mp3"], colspan: 2, is_header: true }]],
        ],
        sub_sections: [
          {
            id: "sub_a",
            title: "A: Bepaald lidwoord",
            source_ref: "G.1a",
            paragraphs: ["Uitleg"],
            tables: [[["ev.", "mv."]]],
            items: [
              { kind: "paragraph", text: "Eerste blok" },
              {
                kind: "table",
                rows: [[{ text: "u bayto", audios: [], rowspan: 2, isHeader: false }]],
              },
            ],
          },
          {
            id: "sub_fallback",
            title: "Fallback",
            paragraphs: ["Para fallback"],
            tables: [[["cel"]]],
          },
        ],
      }),
    };

    const mapped = mapGrammarRow(row);
    expect(mapped.blocks.tables[0][0][0]).toMatchObject({
      text: "u",
      colspan: 2,
      rowspan: 1,
      isHeader: true,
    });
    expect(mapped.blocks.subSections).toHaveLength(2);
    expect(mapped.blocks.subSections[0].sourceRef).toBe("G.1a");
    expect(mapped.blocks.subSections[0].items).toHaveLength(2);
    expect(mapped.blocks.subSections[0].items[0]).toEqual({
      kind: "paragraph",
      text: "Eerste blok",
    });
    expect(mapped.blocks.subSections[1].items).toEqual([
      { kind: "paragraph", text: "Para fallback" },
      {
        kind: "table",
        rows: [
          [
            {
              text: "cel",
              audios: [],
              highlight: null,
              imgs: [],
              colspan: 1,
              rowspan: 1,
              isHeader: false,
            },
          ],
        ],
      },
    ]);
  });

  test("mapReadingRow normalizes paragraphs, sorted glossary, and enriched exercises", () => {
    const row: ReadingTextRow = {
      id: "read_01",
      orderIndex: 1,
      sourceSection: "3.1",
      titleSuraytLat: "Tëšciṯo",
      titleSuraytSerto: "ܬܷܫܥܝܬ݂ܐ",
      titleNl: "Verhaal",
      authorLat: "Jan",
      authorSerto: "ܝܳܚܰܢܰܢ",
      paragraphsJson: JSON.stringify([
        {
          serto: "ܫܠܳܡܐ",
          serto_marked: "ܫܠܳܡܐ[[fn:1]]",
          latin: "šlomo",
          latin_marked: "šlomo[[fn:1]]",
          nl: "Hallo.",
          sentences_nl: ["Hallo.", "  "],
          audio_url: "https://surayt.com/a.mp3",
          audio_alt_url: null,
          audio_verified: true,
        },
      ]),
      commentaryNl: "Notitie",
      glossaryJson: JSON.stringify([
        { num: 2, surayt_lat: "bayto", surayt_serto: "ܒܰܝܬܐ", translation_nl: "huis" },
        { num: 0, surayt_lat: "skip", surayt_serto: "", translation_nl: "skip" },
        { num: 1, surayt_lat: "šlomo", surayt_serto: "ܫܠܳܡܐ", translation_nl: "hallo" },
      ]),
      exercisesJson: JSON.stringify([
        {
          id: "ex_3_1_2_05",
          source_section: "3.1",
          exercise_number: 5,
          instruction_nl: "Zet in meervoud",
          section_key: "B",
          section_title_nl: "Grammatica",
          layout: "grouped",
          exercise_kind: "grammar_rows",
          task_label_nl: "Meervoud",
          grammar_terms: ["serso", ""],
          items: [
            {
              cells: ["bayto", "ܒܰܝܬܐ"],
              audio_candidates: [],
              answer_lat: "bote",
              answer_serto: "ܒܳܬܶܐ",
              hint_paragraph_index: 0,
              answer_fields: [{ label_nl: "Meervoud", latin: "bote", serto: "ܒܳܬܶܐ" }],
              sub_prompts: [{ latin: "a)", serto: "ܐ)" }],
            },
          ],
        },
      ]),
    };

    const mapped = mapReadingRow(row);
    expect(mapped.authorLat).toBe("Jan");
    expect(mapped.paragraphs[0].sertoMarked).toBe("ܫܠܳܡܐ[[fn:1]]");
    expect(mapped.paragraphs[0].sentencesNl).toEqual(["Hallo."]);
    expect(mapped.glossary.map((g) => g.num)).toEqual([1, 2]);
    expect(mapped.exercises[0].layout).toBe("grouped");
    expect(mapped.exercises[0].exerciseKind).toBe("grammar_rows");
    expect(mapped.exercises[0].grammarTerms).toEqual(["serso"]);
    expect(mapped.exercises[0].items[0]).toMatchObject({
      answerLat: "bote",
      answerSerto: "ܒܳܬܶܐ",
      hintParagraphIndex: 0,
      answerFields: [{ labelNl: "Meervoud", latin: "bote", serto: "ܒܳܬܶܐ" }],
      subPrompts: [{ latin: "a)", serto: "ܐ)" }],
    });
  });

  test("mapCultureRow and mapExerciseRow handle invalid JSON safely", () => {
    const culture: CultureNoteRow = {
      id: "cn_1",
      lessonId: "lesson_01",
      sourceSection: "1.1",
      category: "info",
      titleNl: "Cultuur",
      bodyNl: "Tekst",
      tablesJson: "invalid",
      audioUrlsJson: "invalid",
      imagesJson: "invalid",
    };
    expect(mapCultureRow(culture)).toMatchObject({
      tables: [],
      audioUrls: [],
      images: [],
    });

    const ex: LessonExerciseRow = {
      id: "lex_1",
      lessonId: "lesson_01",
      sourceSection: "1.1",
      exerciseNumber: 1,
      instructionNl: "Oefen",
      itemsJson: "invalid",
    };
    expect(mapExerciseRow(ex).items).toEqual([]);
  });
});
