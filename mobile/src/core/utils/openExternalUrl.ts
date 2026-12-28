import { Linking, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import type { SuryoyeTheme } from "../../theme/colors";

export interface OpenExternalUrlColors {
  toolbarColor: string;
  controlsColor: string;
}

const OPEN_URL_STALE_MS = 600;

let inFlight = false;
let lastOpenAttemptAt = 0;
let latestAttemptId = 0;

/**
 * Opens an external URL in the in-app browser on native platforms (Custom Tabs /
 * SFSafariViewController) using SuryoyePalette chrome colors, or via Linking on
 * web and non-HTTP schemes such as mailto:. Guards against rapid double taps
 * while expiring stale in-flight locks after 600 ms so a hanging Custom Tab
 * cannot permanently block external links.
 */
export async function openExternalUrl(
  url: string,
  colors?: OpenExternalUrlColors
): Promise<boolean> {
  const now = Date.now();
  if (inFlight && now - lastOpenAttemptAt < OPEN_URL_STALE_MS) {
    return false;
  }

  inFlight = true;
  lastOpenAttemptAt = now;
  const attemptId = ++latestAttemptId;
  const isHttpUrl = /^https?:\/\//i.test(url);

  try {
    if (Platform.OS === "web" || !isHttpUrl) {
      try {
        await Linking.openURL(url);
        return true;
      } catch (err) {
        console.warn("Failed to open external URL via Linking:", err);
        return false;
      }
    }

    try {
      await WebBrowser.openBrowserAsync(url, {
        toolbarColor: colors?.toolbarColor,
        controlsColor: colors?.controlsColor,
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      });
      return true;
    } catch (err) {
      console.warn("Failed to open URL in in-app browser, falling back to Linking:", err);
      try {
        await Linking.openURL(url);
        return true;
      } catch (fallbackErr) {
        console.warn("Failed to open external URL via Linking:", fallbackErr);
        return false;
      }
    }
  } finally {
    if (attemptId === latestAttemptId) {
      inFlight = false;
    }
  }
}

/**
 * Extracts active theme colors for in-app browser chrome (Custom Tabs / SFSafariViewController).
 */
export function getThemedExternalUrlColors(
  theme: Pick<SuryoyeTheme, "surfaceElevated" | "primaryText">
): OpenExternalUrlColors {
  return {
    toolbarColor: theme.surfaceElevated,
    controlsColor: theme.primaryText,
  };
}

/**
 * Convenience wrapper that opens an external URL styled with Zayto's active theme.
 */
export function openThemedExternalUrl(
  url: string,
  theme: Pick<SuryoyeTheme, "surfaceElevated" | "primaryText">
): Promise<boolean> {
  return openExternalUrl(url, getThemedExternalUrlColors(theme));
}
