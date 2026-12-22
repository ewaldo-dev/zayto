import { Linking, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";

export interface OpenExternalUrlColors {
  toolbarColor: string;
  controlsColor: string;
}

let inFlight = false;

/**
 * Opens an external URL in the in-app browser on native platforms (Custom Tabs /
 * SFSafariViewController) using SuryoyePalette chrome colors, or via Linking on
 * web and non-HTTP schemes such as mailto:. Includes an in-flight guard against
 * rapid double taps.
 */
export async function openExternalUrl(
  url: string,
  colors?: OpenExternalUrlColors
): Promise<boolean> {
  if (inFlight) {
    return false;
  }

  inFlight = true;
  const isHttpUrl = /^https?:\/\//i.test(url);

  try {
    if (Platform.OS === "web" || !isHttpUrl) {
      await Linking.openURL(url);
      return true;
    }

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
  } finally {
    inFlight = false;
  }
}
