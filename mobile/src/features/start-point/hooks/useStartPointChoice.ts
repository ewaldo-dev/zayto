import { useEffect, useRef, useState } from "react";
import { markProgressBackupDirty } from "../../../core/backup/progressBackupService";
import { learningStartRepository } from "../../../core/db/repositories";
import type { LearningStartPoint } from "../../../engine/startPointModel";
import { getFirstStartPoint } from "../model/startPointOptions";

const readStartPoint = () => learningStartRepository.getStartPoint() ?? getFirstStartPoint();

/** Each save gives a new object, so a second failure in a row also releases the lock. */
interface ChoiceState {
  startPoint: LearningStartPoint;
  isSheetOpen: boolean;
  saveFailed: boolean;
}

/** The start point with its sheet, shared by the notice and Settings. */
export function useStartPointChoice(onChanged?: () => void) {
  const [state, setState] = useState<ChoiceState>(() => ({
    startPoint: readStartPoint(),
    isSheetOpen: false,
    saveFailed: false,
  }));
  // State only changes at the next render, and two taps can fall within one frame.
  const savingRef = useRef(false);

  useEffect(() => {
    savingRef.current = false;
  }, [state]);

  /** Runs one save at a time, and returns whether it worked. */
  const save = (write: () => void): boolean => {
    if (savingRef.current) return false;
    savingRef.current = true;
    try {
      write();
      markProgressBackupDirty();
      return true;
    } catch (err) {
      console.warn("Failed to save the start point:", err);
      setState((current) => ({ ...current, isSheetOpen: false, saveFailed: true }));
      return false;
    }
  };

  const choose = (phase: number) => {
    if (save(() => learningStartRepository.choosePhase(phase))) {
      setState({ startPoint: readStartPoint(), isSheetOpen: false, saveFailed: false });
      onChanged?.();
    }
  };

  return {
    ...state,
    save,
    choose,
    openSheet: () => setState((current) => ({ ...current, isSheetOpen: true, saveFailed: false })),
    closeSheet: () => setState((current) => ({ ...current, isSheetOpen: false })),
  };
}
