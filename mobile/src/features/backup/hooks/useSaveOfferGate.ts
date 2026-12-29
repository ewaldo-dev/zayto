import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { claimSaveOffer } from "../engine/saveOfferEngine";

/** Opens the save offer when the learner returns to the tabs after a completed session. */
export function useSaveOfferGate(): void {
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      if (claimSaveOffer()) router.push("/save-progress");
    }, [router])
  );
}
