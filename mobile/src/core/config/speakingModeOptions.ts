import type { ScriptSpeakingMode } from "../db/repositories";

export interface SpeakingModeOptionItem {
  mode: ScriptSpeakingMode;
  titleNl: string;
  subtitleNl: string;
}

export const SPEAKING_PRIVACY_HINT_NL =
  "Hardop nazeggen helpt je sneller onthouden. 100% privé op je toestel.";

/**
 * Concise global summary label for Settings rows and status indicators.
 */
export function getSpeakingModeSummaryNl(mode: ScriptSpeakingMode): string {
  if (mode === "silent") return "Niet meespreken (zonder microfoon)";
  if (mode === "focus") return "Focus (kernklanken en woorden)";
  return "Alle tekens en woorden";
}

/**
 * Builds Dutch speaking-mode radio options shared between global Settings
 * and the per-lesson ScriptLessonSettingsSheet.
 */
export function buildSpeakingModeOptions(totalTargetCount?: number): SpeakingModeOptionItem[] {
  const isLessonScoped = typeof totalTargetCount === "number";
  return [
    {
      mode: "all",
      titleNl: isLessonScoped ? "Alle tekens" : "Alle tekens en woorden",
      subtitleNl: isLessonScoped
        ? `Aanbevolen (${totalTargetCount} tekens)`
        : "Alle tekens in het schrift en kernwoorden in lessen",
    },
    {
      mode: "focus",
      titleNl: "Focus",
      subtitleNl: isLessonScoped
        ? "3 kernklanken"
        : "3 kernklanken in het schrift en kernwoorden in lessen",
    },
    {
      mode: "silent",
      titleNl: "Niet meespreken",
      subtitleNl: "Zonder microfoon",
    },
  ];
}
