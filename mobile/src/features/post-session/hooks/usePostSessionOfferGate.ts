import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { leaveThroughStreakMoment } from "../../streak-moment/engine/streakMomentEngine";
import { claimPostSessionOffer } from "../engine/postSessionOfferEngine";
import { buildPostSessionOfferHref } from "../engine/postSessionOfferRoute";

/**
 * Opens a waiting offer when the learner returns to the tabs after a completed
 * session, or right after closing the level-up that was covering those tabs. A streak screen that
 * slipped past the result, for example through a link, comes here first.
 */
export function usePostSessionOfferGate(): void {
  const router = useRouter();
  const isLevelUpActive = useAppStore((s) => s.showLevelUpModal || s.pendingLevelUp !== null);

  useFocusEffect(
    useCallback(() => {
      if (isLevelUpActive) return;
      leaveThroughStreakMoment(() => {
        const offer = claimPostSessionOffer();
        if (offer) router.push(buildPostSessionOfferHref(offer));
      });
    }, [isLevelUpActive, router])
  );
}
