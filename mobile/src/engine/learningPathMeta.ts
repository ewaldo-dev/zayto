export interface LearningPhase {
  id: number;
  title: string;
  cefrLabel: string;
  promise: string;
  minOrder: number;
  maxOrder: number;
}

export const NON_PATH_LESSON_IDS: ReadonlySet<string> = new Set([
  "lesson_01_olafbeth-1",
  "lesson_02_olafbeth-2",
]);

/**
 * Returns false for textbook alphabet chapters parked at course_part=0 / order_index 98-99.
 * They remain in SQLite to preserve grammar, exercise, and word foreign keys, but never
 * appear on the main learning path, in exams, or as dictionary chapter badges.
 */
export function isPathLesson(lessonId: string | null | undefined): boolean {
  if (!lessonId) return false;
  return !NON_PATH_LESSON_IDS.has(lessonId);
}

export const LEARNING_PHASES: LearningPhase[] = [
  {
    id: 1,
    title: "Eerste gesprekken",
    cefrLabel: "A1",
    promise: "De belangrijkste losse kernwoorden: begroeten, familie, eten en thuis.",
    minOrder: 1,
    maxOrder: 4,
  },
  {
    id: 2,
    title: "Eerste zinnen & praatjes",
    cefrLabel: "A1",
    promise: "Combineer je kernwoorden tot echte zinnen over voorstellen, familie en klokkijken.",
    minOrder: 5,
    maxOrder: 8,
  },
  {
    id: 3,
    title: "Dagelijks leven",
    cefrLabel: "A1",
    promise: "Verdiep je alledaagse woordenschat: straat, diaspora, wonen, keuken en afspreken.",
    minOrder: 9,
    maxOrder: 14,
  },
  {
    id: 4,
    title: "Lichaam, bellen & school",
    cefrLabel: "A1-A2",
    promise: "Leer kernwoorden voor het lichaam, bellen met familie, school, kalender en kleding.",
    minOrder: 15,
    maxOrder: 19,
  },
  {
    id: 5,
    title: "Gesprekken & praktijk",
    cefrLabel: "A2",
    promise:
      "Oefen zinnen bij de dokter, tijdens het leren, kleding kopen, dorpsbezoek en feesten.",
    minOrder: 20,
    maxOrder: 25,
  },
  {
    id: 6,
    title: "Verdieping alledaags leven",
    cefrLabel: "A2",
    promise: "Breid uit met planning, klachten, schoolvakken, kleding en vrije tijd.",
    minOrder: 26,
    maxOrder: 30,
  },
  {
    id: 7,
    title: "Rijke gesprekken",
    cefrLabel: "A2-B1",
    promise: "Praat over gezondheid, studie, stijl en huwelijk.",
    minOrder: 31,
    maxOrder: 34,
  },
  {
    id: 8,
    title: "Reizen & wereld",
    cefrLabel: "B1",
    promise: "Reis naar Tur Abdin, praat over klimaat, studie en de diaspora.",
    minOrder: 35,
    maxOrder: 38,
  },
  {
    id: 9,
    title: "Vloeiend spreken",
    cefrLabel: "B2",
    promise: "Spreek vloeiend over verkeer, vrije tijd, eten, media en moderne communicatie.",
    minOrder: 39,
    maxOrder: 45,
  },
];

export const SHORT_LESSON_TITLES: Record<number, string> = {
  1: "Hallo & bedankt",
  2: "Ouders, oom & opa",
  3: "Water, brood & gastvrijheid",
  4: "Een huis bouwen",
  5: "Voorstellen & hoe gaat het?",
  6: "Over je familie vertellen",
  7: "Boodschappen & aan tafel",
  8: "Klokkijken & dagdelen",
  9: "Op straat & kennismaken",
  10: "Familie in de diaspora",
  11: "Bouwen & wonen",
  12: "Koken & ingrediënten",
  13: "Afspreken & dagindeling",
  14: "Hoe voel je je?",
  15: "Hoofd & zintuigen",
  16: "Bellen met familie",
  17: "In de klas",
  18: "Kalender & seizoenen",
  19: "Kleding & kleuren",
  20: "Het lichaam & bewegen",
  21: "Bij de dokter",
  22: "Leren & taalcursus",
  23: "Kleding passen & kopen",
  24: "Op bezoek op het dorp",
  25: "Feestdagen & Kerstmis",
  26: "Tijd & planning",
  27: "Pijn & klachten",
  28: "School & vakken",
  29: "In de kledingkast",
  30: "Sport & vrije tijd",
  31: "Gezond & fit blijven",
  32: "Praten over studie",
  33: "Complimenten & stijl",
  34: "Liefde & huwelijk",
  35: "Reis naar Tur Abdin",
  36: "Klimaat & water",
  37: "Van Tur Abdin naar Berlijn",
  38: "Studie & opleiding",
  39: "Rijbewijs & verkeer",
  40: "Vrije tijd II",
  41: "Eten & drinken II",
  42: "Media & nieuws",
  43: "Apps & berichten",
  44: "Contact & gesprekken",
  45: "Moderne communicatie",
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
