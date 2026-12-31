import type { ReminderPreset } from "../../../core/db/repositories/ReminderRepository";

export type ActiveReminderPreset = Exclude<ReminderPreset, "off">;

interface ReminderPresetDefinition {
  hour: number;
  minute: number;
  sundayOnly: boolean;
  titleNl: string;
  timeNl: string;
  summaryNl: string;
}

export const REMINDER_PRESETS: Record<ActiveReminderPreset, ReminderPresetDefinition> = {
  afternoon: {
    hour: 16,
    minute: 30,
    sundayOnly: false,
    titleNl: "Elke namiddag",
    timeNl: "16:30",
    summaryNl: "Elke namiddag rond 16:30",
  },
  evening: {
    hour: 20,
    minute: 30,
    sundayOnly: false,
    titleNl: "Elke avond",
    timeNl: "20:30",
    summaryNl: "Elke avond rond 20:30",
  },
  sunday: {
    hour: 16,
    minute: 30,
    sundayOnly: true,
    titleNl: "Alleen op zondag",
    timeNl: "16:30",
    summaryNl: "Elke zondag rond 16:30",
  },
};

export const ACTIVE_REMINDER_PRESETS: readonly ActiveReminderPreset[] = [
  "afternoon",
  "evening",
  "sunday",
];
export const DEFAULT_REMINDER_CHOICE: ActiveReminderPreset = "evening";

export const REMINDER_SETTING_TITLE_NL = "Herinneringen";
export const REMINDER_QUIET_HINT_NL = "Heb je je dagdoel al gehaald, dan blijft het stil.";
export const REMINDER_BLOCKED_STATUS_NL = "Uitgeschakeld in toestelinstellingen";
export const REMINDER_SAVE_FAILED_NL = "Je keuze kon niet worden opgeslagen. Probeer het opnieuw.";

export function describeReminderPreset(preset: ReminderPreset): string {
  return preset === "off" ? "Uit" : REMINDER_PRESETS[preset].summaryNl;
}
