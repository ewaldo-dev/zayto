import { useCallback, useState } from "react";
import { ListChecks } from "lucide-react-native";
import { SettingsToggleRow } from "@suryoye-ui";
import { skippedCheckRepository } from "../../../core/db/repositories";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { useRefreshOnReturn } from "../../../hooks/useRefreshOnReturn";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";

function readHasSkipped(): boolean {
  try {
    return skippedCheckRepository.hasSkippedChapters();
  } catch (err) {
    console.warn("Failed to read the skipped chapters:", err);
    return false;
  }
}

/**
 * Whether there is anything to check. The screen decides, not the row: a section puts a divider
 * around every child, also around one that renders nothing.
 */
export function useHasSkippedChapters(): [boolean, () => void] {
  const [hasSkipped, setHasSkipped] = useState(readHasSkipped);
  const refresh = useCallback(() => setHasSkipped(readHasSkipped()), []);
  useRefreshOnReturn(refresh);
  return [hasSkipped, refresh];
}

/** Turns the check of skipped words off (ADR-025). */
export function SkippedCheckSettingsRow() {
  const theme = useSuryoyeTheme();
  const enabled = useAppStore((s) => s.skippedWordCheck);

  return (
    <SettingsToggleRow
      icon={<ListChecks size={19} color={theme.textSecondary} />}
      label="Overgeslagen woorden controleren"
      sublabel="Hooguit 2 per les"
      value={enabled}
      onValueChange={(next) => updateUserPreferences({ skippedWordCheck: next })}
    />
  );
}
