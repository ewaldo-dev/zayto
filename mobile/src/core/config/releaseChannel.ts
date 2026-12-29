import { Platform } from "react-native";

/**
 * GitHub beta APKs are debug-signed, so the release-signed final version cannot update them:
 * testers have to uninstall first. Play and GitHub release builds use `production`.
 */
export function isBetaRequiringReinstall(
  rawEnv: string | undefined = process.env.EXPO_PUBLIC_APP_ENV,
  platformOs: string = Platform.OS
): boolean {
  return platformOs === "android" && (rawEnv ?? "").trim().toLowerCase() === "preview";
}
