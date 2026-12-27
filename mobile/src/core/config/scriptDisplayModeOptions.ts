import type { ScriptDisplayMode } from "../preferences/userPreferencesModel";

export interface ScriptDisplayModeOptionItem {
  mode: ScriptDisplayMode;
  titleNl: string;
  subtitleNl: string;
}

export const SCRIPT_MODE_SCOPE_HINT_NL =
  "Geldt voor lessen en kaarten. Verhalen, lezen en het woordenboek houden hun eigen weergave.";

export const SCRIPT_MODE_SCOPE_SUBLABEL_NL = "Voor lessen en kaarten";

/**
 * Concise global summary label for Settings rows and status indicators.
 */
export function getScriptDisplayModeSummaryNl(mode: ScriptDisplayMode): string {
  if (mode === "serto_only") return "Alleen Serto";
  if (mode === "latin_only") return "Alleen Latijn";
  return "Serto + Latijn";
}

/**
 * Builds Dutch display-mode radio options shared between onboarding and Settings.
 */
export function buildScriptDisplayModeOptions(): ScriptDisplayModeOptionItem[] {
  return [
    {
      mode: "dual",
      titleNl: "Serto + Latijn",
      subtitleNl: "Serto met Latijnse uitspraak eronder",
    },
    {
      mode: "serto_only",
      titleNl: "Alleen Serto",
      subtitleNl: "Alle teksten in het Syrisch schrift",
    },
    {
      mode: "latin_only",
      titleNl: "Alleen Latijn",
      subtitleNl: "Surayt in Latijnse letters",
    },
  ];
}
