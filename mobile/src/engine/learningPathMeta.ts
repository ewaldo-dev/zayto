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
    promise: "Combineer je kernwoorden tot echte zinnen over voorstellen, familie en afspreken.",
    minOrder: 5,
    maxOrder: 8,
  },
  {
    id: 3,
    title: "Dagelijks Leven",
    cefrLabel: "A1",
    promise: "Verdiep je alledaagse woordenschat: straat, diaspora, wonen, keuken en bellen.",
    minOrder: 9,
    maxOrder: 14,
  },
  {
    id: 4,
    title: "Cultuur & Dorpsleven",
    cefrLabel: "A2",
    promise: "Praat over school, seizoenen, kleding, dorpsbezoek en feestdagen.",
    minOrder: 15,
    maxOrder: 19,
  },
  {
    id: 5,
    title: "Rijke Gesprekken",
    cefrLabel: "A2-B1",
    promise: "Praat over hobby's en bruiloften, plus verdieping in het schrift.",
    minOrder: 20,
    maxOrder: 23,
  },
  {
    id: 6,
    title: "Reizen & Wereld",
    cefrLabel: "B1",
    promise: "Reis naar Tur Abdin, praat over klimaat, studie en de diaspora.",
    minOrder: 24,
    maxOrder: 27,
  },
  {
    id: 7,
    title: "Vloeiend Spreken",
    cefrLabel: "B2",
    promise: "Spreek vloeiend over verkeer, vrije tijd, eten en communicatie.",
    minOrder: 28,
    maxOrder: 31,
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
  8: "Tijd & Afspreken",
  9: "Op Straat & Kennismaken",
  10: "Familie in de Diaspora",
  11: "Bouwen & Wonen",
  12: "Koken & Ingrediënten",
  13: "Bellen & Gezondheid",
  14: "Het Lichaam",
  15: "School & Leren",
  16: "Kalender & Seizoenen",
  17: "Kleding & Kleuren",
  18: "Op Bezoek op het Dorp",
  19: "Feestdagen & Kerstmis",
  20: "Sport & Vrije Tijd",
  21: "Liefde & Huwelijk",
  22: "Bijzondere Klanken",
  23: "Leenwoorden & Uitspraak",
  24: "Reis naar Tur Abdin",
  25: "Klimaat & Water",
  26: "Van Tur Abdin naar Berlijn",
  27: "Studie & Opleiding",
  28: "Rijbewijs & Verkeer",
  29: "Vrije Tijd II",
  30: "Eten & Drinken II",
  31: "Communicatie",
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
