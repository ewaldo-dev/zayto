import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { claimPostSessionOffer } from "../engine/postSessionOfferEngine";
import { buildPostSessionOfferHref } from "../engine/postSessionOfferRoute";

/**
 * Opens a waiting offer when the learner returns to the tabs after a completed
 * session, or right after closing the level-up that was covering those tabs.
 */
export function usePostSessionOfferGate(): void {
  const router = useRouter();
  const isLevelUpActive = useAppStore((s) => s.showLevelUpModal || s.pendingLevelUp !== null);

  useFocusEffect(
    useCallback(() => {
      if (isLevelUpActive) return;
      const offer = claimPostSessionOffer();
      if (offer) router.push(buildPostSessionOfferHref(offer));
    }, [isLevelUpActive, router])
  );
}
