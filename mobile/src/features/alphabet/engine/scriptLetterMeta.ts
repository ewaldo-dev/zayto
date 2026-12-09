/**
 * Pure static Dutch curriculum metadata for the 22 classical Western Syriac (Serto)
 * base letters and 9 extended Surayt variants. Separated from lesson-deck logic
 * to keep curriculum modules cohesive and free of JSX/control flow.
 */

export interface ContrastTwinHint {
  twinOrder: number;
  twinSerto: string;
  twinNameNl: string;
  twinSound: string;
  tipNl: string;
}

/**
 * Consistent, beginner-friendly Dutch letter names without unexplained academic
 * diacritics (e.g. "Bet" instead of "Beṯ", "Dolat" instead of "Dolaḏ").
 */
export const DUTCH_LETTER_NAME_BY_ORDER: Partial<Record<number, string>> = {
  1: "Olaf",
  2: "Bet",
  3: "Bet (zacht: v)",
  4: "Gomal",
  5: "Gomal (zacht: g)",
  6: "Gomal (dzj)",
  7: "Dolat",
  8: "Dolat (zacht: th)",
  9: "He",
  10: "Waw",
  11: "Zay",
  12: "Zay (zj)",
  13: "Het",
  14: "Tet",
  15: "Yud",
  16: "Kof",
  17: "Kof (hard: ch)",
  18: "Lomad",
  19: "Mim",
  20: "Nun",
  21: "Semkat",
  22: "E (Ayn)",
  23: "Fe",
  24: "Fe (hard: p)",
  25: "Sode",
  26: "Qof",
  27: "Rish",
  28: "Shin",
  29: "Shin (tsj)",
  30: "Taw",
  31: "Taw (zacht: th)",
};

export function getDutchLetterName(orderSyriac: number, fallbackNameLat: string): string {
  return DUTCH_LETTER_NAME_BY_ORDER[orderSyriac] ?? fallbackNameLat;
}

/**
 * Plain-Dutch pronunciation cues ONLY for sounds that differ from standard Dutch spelling.
 * Plain Dutch consonants (b, d, h, w, z, k, l, m, n, s, f, p, r, t) intentionally stay
 * omitted to prevent redundant clutter (Mayer & Moreno, 2003).
 */
export const PHONETIC_MIRROR_BY_ORDER: Partial<Record<number, string>> = {
  1: "Klinkt als 'a' of draagt een andere klinker (zoals in 'appel')",
  3: "Zachte 'v' zoals in 'vaas'",
  4: "Harde 'g' zoals in het Engelse 'goal'",
  5: "Zachte 'g' zoals in 'gaan'",
  6: "Klinkt als 'dzj' zoals in 'jeans'",
  8: "Engelse 'th' zoals in 'this'",
  12: "Klinkt als 'zj' zoals in 'journalist'",
  13: "Diepe 'h' achter uit de keel",
  14: "Krachtige, doffe 't' achter in de mond",
  15: "Klinkt als 'j' zoals in 'ja'",
  17: "Harde 'ch' zoals in 'lach'",
  22: "Gespannen keelklank (ayn)",
  25: "Krachtige, doffe 's' achter in de mond",
  26: "Diepe 'k' achter in de keel",
  28: "Klinkt als 'sj' zoals in 'sjaal'",
  29: "Klinkt als 'tsj' zoals in 'chocola'",
  31: "Engelse 'th' zoals in 'think'",
};

/**
 * Concrete Dutch visual shape cues for the 22 base letters so absolute beginners
 * have an immediate visual anchor on first exposure.
 */
export const VISUAL_SHAPE_CUE_BY_ORDER: Partial<Record<number, string>> = {
  1: "Rechtopstaande, licht gebogen lijn",
  2: "Brede, vlakke boog met open linkerkant",
  4: "Kleine schuine haak die naar onderen uitloopt",
  7: "Hoekige vorm met een stip onderaan",
  9: "Twee zachte boogjes, open aan de onderkant",
  10: "Kleine gesloten lus",
  11: "Korte schuine streep naar rechtsonder",
  13: "Hoog, smal boogje met twee pootjes",
  14: "Ronde buik met een hoge lus omhoog",
  15: "Heel klein, laag puntig boogje",
  16: "Klein haakje met een kort staartje omlaag",
  18: "Lange schuine lijn omhoog naar links",
  19: "Gesloten ronde kop met een kort staartje",
  20: "Lange verticale streep die naar onderen zakt",
  21: "Twee kleine rondjes tegen elkaar aan",
  22: "Kleine open haak die naar links opent",
  23: "Ronde boog met een kleine krul naar binnen",
  25: "Smal haakje met een kleine lus aan de basis",
  26: "Ronde kop met een korte lijn naar links",
  27: "Hoekige vorm met een stip bovenaan",
  28: "Drie kleine topjes op een brede basis",
  30: "Hoge boog met een kleine lus aan de voet",
};

/**
 * Visually verified isolated Serto contrast pairs that ONLY look backward
 * (twinOrder < currentOrder) so a learner is never compared against an unseen letter.
 */
export const CONTRAST_TWIN_BY_ORDER: Partial<Record<number, ContrastTwinHint>> = {
  10: {
    twinOrder: 9,
    twinSerto: "ܗ",
    twinNameNl: "He",
    twinSound: "h",
    tipNl: "Waw (w) is een dichte lus; He (h) is open onderaan.",
  },
  15: {
    twinOrder: 13,
    twinSerto: "ܚ",
    twinNameNl: "Het",
    twinSound: "ḥ",
    tipNl: "Yud (y) is een klein puntig boogje; Het (ḥ) is hoger en breder.",
  },
  27: {
    twinOrder: 7,
    twinSerto: "ܕ",
    twinNameNl: "Dolat",
    twinSound: "d",
    tipNl: "Rish (r) heeft de punt boven; Dolat (d) heeft de punt onder.",
  },
};
