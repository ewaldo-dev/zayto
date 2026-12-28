import type { ScriptDisplayMode } from "../preferences/userPreferencesModel";

/**
 * Backward-compatible re-exports for existing sheet and test imports.
 */
export {
  SCRIPT_MODE_SCOPE_HINT_NL,
  SCRIPT_MODE_SCOPE_SUBLABEL_NL,
} from "./learningPreferencesCopy";

export interface ScriptDisplayModeOptionItem {
  mode: ScriptDisplayMode;
  titleNl: string;
  subtitleNl: string;
}

/**
 * Concise global summary label for Settings rows and status indicators.
 */
export function getScriptDisplayModeSummaryNl(mode: ScriptDisplayMode): string {
  if (mode === "serto_only") return "Alleen Serto";
  if (mode === "latin_only") return "Alleen Latijn";
  return "Serto + Latijn";
}

/**
 * Builds Dutch radio options for the Settings script-display sheet.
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
      subtitleNl: "Serto zonder Latijnse uitspraak",
    },
    {
      mode: "latin_only",
      titleNl: "Alleen Latijn",
      subtitleNl: "Surayt in Latijnse letters",
    },
  ];
}
