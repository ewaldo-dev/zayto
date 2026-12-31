export interface ReminderMessage {
  title: string;
  body: string;
  /** Only shown while speaking practice is on. */
  needsSpeaking?: boolean;
}

/** For learners who have no learned words yet: promises letters only, never understanding. */
export const SCRIPT_REMINDERS_NL: readonly ReminderMessage[] = [
  { title: "Welke letters ken je nog?", body: "Fris ze in een paar minuten op." },
  {
    title: "Je ziet ze vaker dan je denkt.",
    body: "In de kerk, op een ketting, op een kaart. Oefen een paar Serto-letters.",
  },
  {
    title: "Van klank naar letter.",
    body: "Veel klanken ken je misschien al. Nu de letters erbij.",
  },
  { title: "Eén korte ronde is genoeg.", body: "Fris een paar letters op." },
];

/** Follows "Nog 10 XP tot je dagdoel." once half of today's goal is reached; never pressure. */
export const GOAL_REMINDER_BODIES_NL: readonly string[] = [
  "Een korte ronde brengt je verder.",
  "Kies een oefening die nu bij je past.",
  "Een paar minuten, wanneer het jou uitkomt.",
];

export const WORD_REMINDERS_NL: readonly ReminderMessage[] = [
  { title: "Hoe zei je dat ook alweer?", body: "Haal een paar Surayt-woorden terug." },
  { title: "Het ligt op het puntje van je tong.", body: "Herhaal woorden die je al eens zag." },
  {
    title: "Eerst even zonder publiek.",
    body: "Zeg een paar woorden hardop.",
    needsSpeaking: true,
  },
  {
    title: "Half Surayt, half Nederlands?",
    body: "Heel normaal. Pak er vandaag één woord bij.",
  },
  {
    title: "Voor de volgende keer bij familie.",
    body: "Herhaal een woord dat je daar kunt gebruiken.",
  },
  { title: "Je weet meer dan je denkt.", body: "Kijk welke woorden vanzelf komen." },
  {
    title: "Welk woord gebruik jij deze week?",
    body: "Kies er één en zeg het tegen iemand.",
  },
  { title: "Kleine ronde Surayt?", body: "Een paar woorden, ook zonder internet." },
];
