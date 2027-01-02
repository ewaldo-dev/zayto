/** Every row of Settings with the words that find it, in the order of the screen. */
import { DAILY_GOAL_OPTIONS } from "../../../core/config/dailyGoalOptions";
import {
  EXAM_LEVEL_TITLE_NL,
  EXAM_LEVELS,
  getExamLevelSummaryNl,
} from "../../../core/config/examLevelOptions";
import {
  SCRIPT_MODE_SETTING_TITLE_NL,
  SILENT_MODE_LABEL_NL,
  SPEAKING_SETTINGS_TITLE_NL,
} from "../../../core/config/learningPreferencesCopy";
import { buildScriptDisplayModeOptions } from "../../../core/config/scriptDisplayModeOptions";
import { buildSpeakingModeOptions } from "../../../core/config/speakingModeOptions";
import { getLearningPath } from "../../../engine/learningPathMeta";
import { BACKUP_SCREEN_TITLE_NL } from "../../backup/model/backupCopy";
import { REMINDER_PRESETS, REMINDER_SETTING_TITLE_NL } from "../../reminders/model/reminderPresets";
import type { SettingsSearchEntry } from "./settingsSearchModel";

export type SettingsRowId =
  | "scriptMode"
  | "startPoint"
  | "examLevel"
  | "skippedCheck"
  | "silentMode"
  | "speakingMode"
  | "autoPlayAudio"
  | "soundEffects"
  | "vibration"
  | "dailyGoal"
  | "reminders"
  | "backup"
  | "feedback"
  | "shakeFeedback"
  | "support"
  | "storeReview"
  | "about"
  | "licenses"
  | "sourceCode"
  | "crashReports"
  | "privacyPolicy"
  | "terms";

export const SETTINGS_SECTION_TITLES_NL = {
  lessons: "Lessen en toetsen",
  sound: "Geluid en spreken",
  daily: "Dagelijks oefenen",
  progress: "Je voortgang",
  help: "Feedback en hulp",
  about: "Over Zayto",
  privacy: "Privacy en gegevens",
} as const;

const { lessons, sound, daily, progress, help, about, privacy } = SETTINGS_SECTION_TITLES_NL;

const entry = (section: string, title: string, ...keywords: string[]): SettingsSearchEntry => ({
  section,
  title,
  keywords,
});

export const SETTINGS_SEARCH_INDEX: Record<SettingsRowId, SettingsSearchEntry> = {
  scriptMode: entry(
    lessons,
    SCRIPT_MODE_SETTING_TITLE_NL,
    "serto latijn letters lettertype transcriptie weergave",
    ...buildScriptDisplayModeOptions().map((option) => option.titleNl)
  ),
  startPoint: entry(lessons, "Startpunt", "leerpad niveau beginnen hoofdstuk deel advies"),
  examLevel: entry(
    lessons,
    EXAM_LEVEL_TITLE_NL,
    "examen fasetoets schriftles schriftlessen slagen cijfer percentage moeilijkheid",
    ...EXAM_LEVELS.map(getExamLevelSummaryNl)
  ),
  skippedCheck: entry(lessons, "Overgeslagen woorden controleren", "fasetoets herhalen"),
  silentMode: entry(sound, SILENT_MODE_LABEL_NL, "mute dempen trein geluid luisteren"),
  speakingMode: entry(
    sound,
    SPEAKING_SETTINGS_TITLE_NL,
    "microfoon uitspraak nazeggen",
    ...buildSpeakingModeOptions().map((option) => option.titleNl)
  ),
  autoPlayAudio: entry(sound, "Uitspraak automatisch afspelen", "audio geluid voorlezen"),
  soundEffects: entry(sound, "Geluidseffecten", "geluid tonen piepjes volume"),
  vibration: entry(sound, "Trillingen", "trillen vibratie haptiek"),
  dailyGoal: entry(
    daily,
    "Dagdoel",
    "xp doel reeks",
    ...DAILY_GOAL_OPTIONS.map((option) => option.titleNl)
  ),
  reminders: entry(
    daily,
    REMINDER_SETTING_TITLE_NL,
    "melding notificatie push tijdstip",
    ...Object.values(REMINDER_PRESETS).map((preset) => preset.titleNl)
  ),
  backup: entry(
    progress,
    BACKUP_SCREEN_TITLE_NL,
    "back-up export import opslaan terugzetten herstellen nieuwe telefoon overzetten"
  ),
  feedback: entry(help, "Feedback of fout melden", "bug probleem klacht idee vertaling"),
  shakeFeedback: entry(help, "Schudden voor feedback", "schud"),
  support: entry(help, "Ondersteuning", "help vraag faq contact"),
  storeReview: entry(about, "Beoordeel Zayto", "recensie review sterren winkel store"),
  about: entry(about, "Over Zayto en bronnen", "versie info makers"),
  licenses: entry(about, "Open-source licenties", "licentie"),
  sourceCode: entry(about, "Broncode op GitHub", "code open source"),
  crashReports: entry(privacy, "Anonieme crashrapporten", "sentry fouten diagnose"),
  privacyPolicy: entry(privacy, "Privacyverklaring", "avg persoonsgegevens"),
  terms: entry(privacy, "Gebruikersvoorwaarden", "regels juridisch"),
};

export interface SettingsAvailability {
  isWeb: boolean;
  hasSkippedChapters: boolean;
  canReviewInStore: boolean;
}

/** The rows that exist right now. The screen shows and searches only these. */
export function getAvailableSettingsRows({
  isWeb,
  hasSkippedChapters,
  canReviewInStore,
}: SettingsAvailability): SettingsRowId[] {
  const absent = new Set<SettingsRowId>();
  if (isWeb) {
    for (const id of ["vibration", "reminders", "backup", "shakeFeedback"] as const) absent.add(id);
  }
  if (!getLearningPath().previousPath) absent.add("startPoint");
  if (!hasSkippedChapters) absent.add("skippedCheck");
  if (!canReviewInStore) absent.add("storeReview");
  return (Object.keys(SETTINGS_SEARCH_INDEX) as SettingsRowId[]).filter((id) => !absent.has(id));
}
