import { useState } from "react";
import { updateUserPreferences } from "../core/preferences/userPreferencesActions";
import type { UserPreferences } from "../core/preferences/userPreferencesModel";
import { useAppStore } from "../store/useAppStore";

/**
 * State of a sheet that stores one preference on tap. It closes once the choice is stored and
 * stays open with `saveFailed` when that did not work.
 */
export function usePreferenceSheet<K extends "examLevel" | "dailyGoal">(key: K) {
  const value: UserPreferences[K] = useAppStore((s) => s[key]);
  const [isOpen, setIsOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const open = () => {
    setSaveFailed(false);
    setIsOpen(true);
  };

  const close = () => setIsOpen(false);

  const select = (next: UserPreferences[K]) => {
    const isStored = updateUserPreferences({ [key]: next });
    setSaveFailed(!isStored);
    if (isStored) close();
  };

  return { value, isOpen, saveFailed, open, close, select };
}
