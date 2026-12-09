import fs from "fs";
import path from "path";
import initSqlJs from "sql.js";
import { AlphabetExampleItem, AlphabetLetterItem } from "../../../src/core/db/repositories";
import { WordRow } from "../../../src/db/schema";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import {
  ALL_ENRICHMENT_WORD_IDS,
  buildLetterJoiningForms,
  cleanAlphabetDutchText,
  enrichLettersWithDictionaryWords,
  getCardAudioTarget,
  getLetterPronunciationNoteNl,
  getLetterSoundSummaryNl,
  normalizeSyriacDiacriticsForMatch,
} from "../../../src/features/alphabet/model/alphabetHubModel";
import { buildScriptLessonDeck } from "../../../src/features/alphabet/engine/scriptCurriculum";

function parseJsonExamples(raw: unknown): AlphabetExampleItem[] {
  try {
    const parsed = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item: Record<string, unknown>) => ({
      suraytLat: String(item.surayt_lat ?? ""),
      suraytSerto: String(item.surayt_serto ?? ""),
      translationNl: String(item.translation_nl ?? ""),
      highlightLatin: typeof item.highlight_latin === "string" ? item.highlight_latin : null,
      highlightSerto: typeof item.highlight_serto === "string" ? item.highlight_serto : null,
      audioUrl: typeof item.audio_url === "string" ? item.audio_url : null,
      audioAltUrl: typeof item.audio_alt_url === "string" ? item.audio_alt_url : null,
      audioVerified: Boolean(item.audio_verified),
    }));
  } catch {
    return [];
  }
}

describe("alphabetDataQuality (read-only surayt.db audit)", () => {
  let enrichedLetters: AlphabetLetterItem[] = [];

  beforeAll(async () => {
    const SQL = await initSqlJs();
    const dbPath = path.resolve(__dirname, "../../../assets/database/surayt.db");
    const db = new SQL.Database(fs.readFileSync(dbPath));

    try {
      const letterStmt = db.prepare("SELECT * FROM alphabet_letters ORDER BY order_syriac");
      const rawLetters: AlphabetLetterItem[] = [];
      while (letterStmt.step()) {
        const r = letterStmt.getAsObject();
        rawLetters.push({
          id: String(r.id),
          orderSyriac: Number(r.order_syriac),
          orderLatin: Number(r.order_latin),
          nameLat: String(r.name_lat),
          latinChar: String(r.latin_char),
          latinUpper: String(r.latin_upper),
          phoneticValue: String(r.phonetic_value),
          sertoIsolated: String(r.serto_isolated),
          sertoInitial: String(r.serto_initial ?? ""),
          sertoMedial: String(r.serto_medial ?? ""),
          sertoFinal: String(r.serto_final ?? ""),
          joiningType: r.joining_type === "right_only" ? "right_only" : "dual",
          exampleInitialSerto: String(r.example_initial_serto ?? ""),
          exampleMedialSerto: String(r.example_medial_serto ?? ""),
          exampleFinalSerto: String(r.example_final_serto ?? ""),
          isBegadkefat: Number(r.is_begadkefat) === 1,
          begadkefatExamples: parseJsonExamples(r.begadkefat_json),
          pronunciationNoteNl: String(r.pronunciation_note_nl ?? ""),
          examples: parseJsonExamples(r.examples_json),
          audioUrl: typeof r.audio_url === "string" ? r.audio_url : null,
          audioAltUrl: typeof r.audio_alt_url === "string" ? r.audio_alt_url : null,
          audioVerified: Number(r.audio_verified) === 1,
          audioKind:
            r.audio_kind === "letter_name" && Boolean(r.audio_url) ? "letter_name" : "none",
          audioExampleLabel: String(r.audio_example_label ?? ""),
        });
      }
      letterStmt.free();

      const placeholders = ALL_ENRICHMENT_WORD_IDS.map(() => "?").join(", ");
      const wordStmt = db.prepare(`SELECT * FROM words WHERE id IN (${placeholders})`);
      wordStmt.bind(ALL_ENRICHMENT_WORD_IDS);
      const dictWords: WordRow[] = [];
      while (wordStmt.step()) {
        const w = wordStmt.getAsObject();
        dictWords.push({
          ...SAMPLE_WORDS[0],
          id: String(w.id),
          suraytLat: String(w.surayt_lat),
          suraytSerto: String(w.surayt_serto),
          translationNl: String(w.translation_nl),
          audioUrl: typeof w.audio_url === "string" ? w.audio_url : null,
        });
      }
      wordStmt.free();

      enrichedLetters = enrichLettersWithDictionaryWords(rawLetters, dictWords);
    } finally {
      db.close();
    }
  });

  test("all 31 letters have non-empty, typo-free Dutch notes, clean sound labels, and valid joining forms", () => {
    expect(enrichedLetters).toHaveLength(31);

    for (const letter of enrichedLetters) {
      const soundSummary = getLetterSoundSummaryNl(letter);
      const note = getLetterPronunciationNoteNl(letter);
      const joining = buildLetterJoiningForms(letter);

      expect(soundSummary.length).toBeGreaterThan(4);
      expect(soundSummary).not.toContain("klank: -");
      expect(soundSummary).not.toContain("\u2014");
      expect(soundSummary).not.toContain("\u00B7");

      expect(note.length).toBeGreaterThan(8);
      expect(note).not.toMatch(/\bvanv\b|\bvanwin\b|\bmeligof\b|\bjaz\b/);
      expect(note).not.toContain("\u2014");
      expect(note).not.toContain("\u00B7");

      expect(joining.cards.length).toBe(letter.joiningType === "right_only" ? 2 : 4);
      for (const card of joining.cards) {
        expect(card.glyphSerto).not.toContain("-");
        expect(card.contextSerto).not.toContain("...");
      }
    }
  });

  test("Olaf, Bet, and Fe (hard: p) are enriched with verified dictionary examples and audio", () => {
    const olaf = enrichedLetters.find((l) => l.orderSyriac === 1)!;
    const bet = enrichedLetters.find((l) => l.orderSyriac === 2)!;
    const feHardP = enrichedLetters.find((l) => l.orderSyriac === 24)!;

    expect(olaf.examples.length).toBeGreaterThanOrEqual(2);
    expect(bet.examples.length).toBeGreaterThanOrEqual(2);
    expect(feHardP.examples.length).toBeGreaterThanOrEqual(2);
    expect(getCardAudioTarget(feHardP)?.audioUrl).toBeTruthy();

    const baytoBeg = bet.begadkefatExamples.find((ex) => ex.suraytLat.toLowerCase() === "bayto");
    expect(baytoBeg?.audioUrl).toBeTruthy();
  });

  test("cleanAlphabetDutchText and normalizeSyriacDiacriticsForMatch fix known scraped defects", () => {
    expect(cleanAlphabetDutchText("uitspraak vanv in very")).toBe("uitspraak van v in very");
    expect(cleanAlphabetDutchText("uitspraak vanwin what")).toBe("uitspraak van w in what");
    expect(cleanAlphabetDutchText("in meligof vocht")).toBe("in melig of vocht");
    expect(cleanAlphabetDutchText("jaz")).toBe("jas");
    expect(normalizeSyriacDiacriticsForMatch("ܒ\u0323ܝܝܰܢܰܐ")).toBe("ܒ\u0742ܝܝܰܢܰܐ");
  });

  test("Lesson 5 variant intro cards pick matching examples (villa for v, never bayto) and bayṭar has its own audio", () => {
    const deck = buildScriptLessonDeck("script_04_forms_begadkefat", enrichedLetters, [], {
      rng: () => 0.25,
    });
    expect(deck?.introCards).toHaveLength(9);

    const expectedExampleByOrder: Record<number, string> = {
      3: "villa",
      5: "ġalṭo",
      6: "jëddo",
      8: "aḏno",
      12: "žäbaše",
      17: "xabro",
      24: "plan",
      29: "čanṭa",
      31: "iqarṯo",
    };

    for (const [orderStr, expectedLatin] of Object.entries(expectedExampleByOrder)) {
      const order = Number(orderStr);
      const card = deck?.introCards.find((c) => c.orderSyriac === order);
      expect(card?.exampleWord?.latin).toBe(expectedLatin);
      expect(card?.exampleWord?.audioUrl).toBeTruthy();
    }

    const tet = enrichedLetters.find((l) => l.orderSyriac === 14)!;
    const baytar = tet.examples.find((ex) => ex.suraytLat.toLowerCase() === "bayṭar");
    const tebbax = tet.examples.find((ex) => ex.suraytLat.toLowerCase() === "ṭëbbax");
    expect(baytar?.audioUrl).toBe("https://textbook.surayt.com/files/20908.mp3");
    expect(baytar?.audioUrl).not.toBe(tebbax?.audioAltUrl);
  });
});
