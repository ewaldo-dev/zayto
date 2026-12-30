import { requireOptionalNativeModule } from "expo";
import { AppState } from "react-native";

interface ZaytoTimeZoneNativeModule {
  /** False when the engine could not be reached. */
  resetCache(): boolean;
}

/**
 * Makes `Date` follow the current time zone of the device. Hermes keeps the first one it read, so
 * after a trip local days and reminder times would stay wrong while the app is in memory.
 * Does nothing on iOS, on web, and in builds without the native module; never throws.
 */
export function resetLocalTimeZoneCache(): void {
  try {
    const native = requireOptionalNativeModule<ZaytoTimeZoneNativeModule>("ZaytoTimeZone");
    if (native?.resetCache() === false) console.warn("The engine kept the old time zone.");
  } catch (err) {
    console.warn("Failed to refresh the time zone:", err);
  }
}

/** Refreshes the time zone when the app opens or closes, until the returned function is called. */
export function startLocalTimeZoneSync(): () => void {
  const subscription = AppState.addEventListener("change", (nextState) => {
    if (nextState === "active" || nextState === "background") resetLocalTimeZoneCache();
  });
  return () => subscription.remove();
}
