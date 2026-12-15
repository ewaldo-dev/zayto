export interface LearningPhase {
  id: number;
  title: string;
  cefrLabel: string;
  promise: string;
  minOrder: number;
  maxOrder: number;
}

export const LEARNING_PHASES: LearningPhase[] = [
  {
    id: 1,
    title: "Eerste Gesprekken",
    cefrLabel: "A1",
    promise: "De belangrijkste losse kernwoorden: begroeten, familie, eten en thuis.",
    minOrder: 1,
    maxOrder: 4,
  },
  {
    id: 2,
    title: "Eerste Zinnen & Praatjes",
    cefrLabel: "A1",
    promise: "Combineer je kernwoorden tot echte zinnen over voorstellen, familie en klokkijken.",
    minOrder: 5,
    maxOrder: 8,
  },
  {
    id: 3,
    title: "Dagelijks Leven",
    cefrLabel: "A1",
    promise: "Verdiep je alledaagse woordenschat: straat, diaspora, wonen, keuken en afspreken.",
    minOrder: 9,
    maxOrder: 14,
  },
  {
    id: 4,
    title: "Lichaam, Bellen & School",
    cefrLabel: "A1-A2",
    promise: "Leer kernwoorden voor het lichaam, bellen met familie, school, kalender en kleding.",
    minOrder: 15,
    maxOrder: 19,
  },
  {
    id: 5,
    title: "Gesprekken & Praktijk",
    cefrLabel: "A2",
    promise:
      "Oefen zinnen bij de dokter, tijdens het leren, kleding kopen, dorpsbezoek en feesten.",
    minOrder: 20,
    maxOrder: 25,
  },
  {
    id: 6,
    title: "Verdieping Alledaags Leven",
    cefrLabel: "A2",
    promise: "Breid uit met planning, klachten, schoolvakken, kleding en vrije tijd.",
    minOrder: 26,
    maxOrder: 30,
  },
  {
    id: 7,
    title: "Rijke Gesprekken & Uitspraak",
    cefrLabel: "A2-B1",
    promise: "Praat over gezondheid, studie, stijl en huwelijk, plus verdieping in het schrift.",
    minOrder: 31,
    maxOrder: 36,
  },
  {
    id: 8,
    title: "Reizen & Wereld",
    cefrLabel: "B1",
    promise: "Reis naar Tur Abdin, praat over klimaat, studie en de diaspora.",
    minOrder: 37,
    maxOrder: 40,
  },
  {
    id: 9,
    title: "Vloeiend Spreken",
    cefrLabel: "B2",
    promise: "Spreek vloeiend over verkeer, vrije tijd, eten, media en moderne communicatie.",
    minOrder: 41,
    maxOrder: 47,
  },
];

export const SHORT_LESSON_TITLES: Record<number, string> = {
  1: "Hallo & Bedankt",
  2: "Ouders, Oom & Opa",
  3: "Water, Brood & Gastvrijheid",
  4: "In en om het Huis",
  5: "Voorstellen & Hoe gaat het?",
  6: "Over je Familie Vertellen",
  7: "Boodschappen & Aan Tafel",
  8: "Klokkijken & Dagdelen",
  9: "Op Straat & Kennismaken",
  10: "Familie in de Diaspora",
  11: "Bouwen & Wonen",
  12: "Koken & Ingrediënten",
  13: "Afspreken & Dagindeling",
  14: "Hoe Voel Je Je?",
  15: "Hoofd & Zintuigen",
  16: "Bellen met Familie",
  17: "In de Klas",
  18: "Kalender & Seizoenen",
  19: "Kleding & Kleuren",
  20: "Het Lichaam & Bewegen",
  21: "Bij de Dokter",
  22: "Leren & Taalcursus",
  23: "Kleding Passen & Kopen",
  24: "Op Bezoek op het Dorp",
  25: "Feestdagen & Kerstmis",
  26: "Tijd & Planning",
  27: "Pijn & Klachten",
  28: "School & Vakken",
  29: "In de Kledingkast",
  30: "Sport & Vrije Tijd",
  31: "Gezond & Fit Blijven",
  32: "Praten over Studie",
  33: "Complimenten & Stijl",
  34: "Liefde & Huwelijk",
  35: "Bijzondere Klanken",
  36: "Leenwoorden & Uitspraak",
  37: "Reis naar Tur Abdin",
  38: "Klimaat & Water",
  39: "Van Tur Abdin naar Berlijn",
  40: "Studie & Opleiding",
  41: "Rijbewijs & Verkeer",
  42: "Vrije Tijd II",
  43: "Eten & Drinken II",
  44: "Media & Nieuws",
  45: "Apps & Berichten",
  46: "Contact & Gesprekken",
  47: "Moderne Communicatie",
};

export function getShortLessonTitle(orderIndex: number, fallbackTitleNl: string): string {
  return SHORT_LESSON_TITLES[orderIndex] ?? getCleanLessonTitle(fallbackTitleNl);
}

/**
 * Removes an optional duplicate prefix like "Les 3: " from the Dutch lesson title.
 */
function getCleanLessonTitle(titleNl: string): string {
  return titleNl.replace(/^Les\s+\d+\s*:\s*/i, "").trim();
}

export interface LessonRoundMeta {
  totalRounds: number;
  completedRounds: number;
  currentRound: number;
}

export function getDisplayPhaseNumber(phaseId: number): number {
  return phaseId + 1;
}

export function estimateRoundMinutes(
  totalWords: number,
  learnedWords: number,
  batchSize = 4
): number {
  const remaining = Math.max(1, totalWords - learnedWords);
  const roundSize = Math.min(batchSize, remaining);
  return Math.max(2, Math.min(5, Math.ceil(roundSize * 0.75)));
}

export function getLessonRoundMeta(
  learnedWords: number,
  totalWords: number,
  batchSize = 4
): LessonRoundMeta {
  const totalRounds = Math.max(1, Math.ceil(totalWords / batchSize));
  const completedRounds =
    totalWords > 0 && learnedWords >= totalWords
      ? totalRounds
      : Math.min(totalRounds - 1, Math.floor(learnedWords / batchSize));
  const currentRound = Math.min(totalRounds, completedRounds + 1);
  return { totalRounds, completedRounds, currentRound };
}
