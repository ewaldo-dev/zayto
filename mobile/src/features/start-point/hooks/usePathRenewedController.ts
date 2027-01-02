import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { learningStartRepository } from "../../../core/db/repositories";
import { useStartPointChoice } from "./useStartPointChoice";

/** State of the one-time notice that the learning path was renewed (ADR-029). */
export function usePathRenewedController() {
  const router = useRouter();
  const choice = useStartPointChoice();
  const [isSaving, setIsSaving] = useState(false);

  const handleContinue = () => {
    if (isSaving || !choice.save(() => learningStartRepository.markNoticeSeen())) return;
    setIsSaving(true);
    router.replace("/(tabs)/learn");
  };

  const handleBack = () => {
    if (isSaving) return;
    if (choice.isSheetOpen) choice.closeSheet();
    // After a restored backup another screen can lie below this one, so never just go back.
    else BackHandler.exitApp();
  };
  const handleBackRef = useRef(handleBack);
  useEffect(() => {
    handleBackRef.current = handleBack;
  });

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBackRef.current();
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  return { ...choice, isSaving, handleContinue };
}
