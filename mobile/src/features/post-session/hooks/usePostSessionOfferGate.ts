import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { claimPostSessionOffer } from "../engine/postSessionOfferEngine";
import { buildPostSessionOfferHref } from "../engine/postSessionOfferRoute";

/**
 * Opens a waiting offer when the learner returns to the tabs after a
 * session, or right after closing the level-up or streak screen that was covering those tabs.
 */
export function usePostSessionOfferGate(): void {
  const router = useRouter();
  const isCovered = useAppStore(
    (s) =>
      s.showLevelUpModal ||
      s.pendingLevelUp !== null ||
      s.activeStreakMoment !== null ||
      s.isLeavingSession
  );

  useFocusEffect(
    useCallback(() => {
      if (isCovered) return;
      const offer = claimPostSessionOffer();
      if (offer) router.push(buildPostSessionOfferHref(offer));
    }, [isCovered, router])
  );
}
