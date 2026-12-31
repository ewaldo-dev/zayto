import { Platform } from "react-native";

export const DEFAULT_CRASH_REPORTING_ENABLED = false;

/** Off on iOS: the app cannot see the mute switch, so a tone could sound in a silent room. */
export const DEFAULT_SOUND_EFFECTS_ENABLED = Platform.OS !== "ios";
