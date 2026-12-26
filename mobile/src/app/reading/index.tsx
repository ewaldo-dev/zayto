import { Redirect, useLocalSearchParams } from "expo-router";

/**
 * Legacy /reading fallback route that redirects deep links into the unified
 * Naslag tab (DictionaryScreen) with the matching section preselected.
 */
export default function ReadingIndexRedirect() {
  const { tab } = useLocalSearchParams<{ tab?: string | string[] }>();
  const rawTab = Array.isArray(tab) ? tab[0] : tab;
  const section = rawTab?.toLowerCase() === "surcofo" ? "surcofo" : "readings";

  return (
    <Redirect
      href={{
        pathname: "/(tabs)/dictionary",
        params: { section },
      }}
    />
  );
}
