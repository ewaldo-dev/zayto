import { alphabetLetters, alphabetVowels, lessons, words } from "../../../src/db/schema";
import { SCRIPT_VARIANT_ORDERS } from "../../../src/features/alphabet/engine/scriptExamEngine";

export function seedSampleAlphabet(db: any) {
  for (let order = 1; order <= 31; order++) {
    db.insert(alphabetLetters)
      .values({
        id: `letter_${String(order).padStart(2, "0")}`,
        orderSyriac: order,
        orderLatin: order,
        nameLat: `Letter ${order}`,
        latinChar: `c${order}`,
        latinUpper: `C${order}`,
        phoneticValue: `c${order}`,
        sertoIsolated: "ܐ",
        isVariant: SCRIPT_VARIANT_ORDERS.has(order) ? 1 : 0,
      })
      .run();
  }

  for (let idx = 1; idx <= 7; idx++) {
    db.insert(alphabetVowels)
      .values({
        id: `vowel_surayt_${idx}`,
        orderIndex: idx,
        system: "surayt",
        nameLat: `Vowel ${idx}`,
        latinValue: `v${idx}`,
        symbolSerto: "ܰ",
      })
      .run();
  }
}

export function seedSampleCurriculum(db: any) {
  // Seed 6 lessons (Phase 1: orders 1..4, Phase 2: orders 5..6) with 4 words each
  for (let order = 1; order <= 6; order++) {
    const lessonId = `lesson_${String(order).padStart(2, "0")}`;
    db.insert(lessons)
      .values({
        id: lessonId,
        slug: lessonId,
        titleNl: `Les ${order}`,
        titleSuraytLat: `Darso ${order}`,
        titleSuraytSerto: "ܕܰܪܣܐ",
        locationTheme: "Tur Abdin",
        orderIndex: order,
        coursePart: 1,
        sourceSection: `1.${order}`,
        descriptionNl: `Beschrijving ${order}`,
      })
      .run();

    for (let w = 1; w <= 4; w++) {
      db.insert(words)
        .values({
          id: `${lessonId}_w${w}`,
          lessonId,
          suraytLat: `word_${order}_${w}`,
          suraytLatSearch: `word_${order}_${w}`,
          suraytSerto: "ܫܠܳܡܐ",
          suraytSertoUnvocalized: "ܫܠܡܐ",
          partOfSpeech: "noun",
          translationNl: `woord ${order}-${w}`,
          translationEn: `word ${order}-${w}`,
          translationDe: `Wort ${order}-${w}`,
          category: "alledaags",
        })
        .run();
    }
  }
}
