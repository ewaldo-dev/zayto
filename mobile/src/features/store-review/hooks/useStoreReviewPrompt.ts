import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useNavigation } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { maybeRequestStoreReview } from "../engine/storeReviewService";
import {
  LEVEL_UP_SUPPRESSION_MS,
  STORE_REVIEW_PROMPT_DELAY_MS,
  StoreReviewPeakMoment,
} from "../model/storeReviewPolicy";

interface UseStoreReviewPromptParams {
  eligible: boolean;
  moment: StoreReviewPeakMoment;
}

interface OptionalNavigationLike {
  isFocused?: () => boolean;
  addListener?: (event: "focus" | "blur", callback: () => void) => (() => void) | undefined;
}

function useOptionalNavigation(): OptionalNavigationLike | null {
  try {
    return useNavigation() as OptionalNavigationLike;
  } catch {
    return null;
  }
}

function isLevelUpCurrentlySuppressed(): boolean {
  const state = useAppStore.getState();
  if (state.showLevelUpModal || state.pendingLevelUp !== null) {
    return true;
  }
  if (
    state.lastLevelUpActiveAtMs !== null &&
    Date.now() - state.lastLevelUpActiveAtMs < LEVEL_UP_SUPPRESSION_MS
  ) {
    return true;
  }
  return false;
}

/**
 * Triggers a delayed, silent native store review prompt on a Peak-End summary screen.
 * Permanently suppresses the prompt for this mounted summary if interrupted by a
 * level-up, streak screen, feedback modal, blur/navigation away, or app backgrounding so the dialog
 * never appears on top of another modal or after returning to an old screen.
 */
export function useStoreReviewPrompt({ eligible, moment }: UseStoreReviewPromptParams): void {
  const navigation = useOptionalNavigation();
  const attemptedRef = useRef(false);
  const suppressedRef = useRef(false);
  const isFocusedRef = useRef(true);

  useEffect(() => {
    if (!eligible || attemptedRef.current || suppressedRef.current) {
      return;
    }

    // Read here, not during render: listeners are not attached while !eligible.
    isFocusedRef.current =
      typeof navigation?.isFocused === "function" ? navigation.isFocused() : true;

    // Immediate snapshot: if a level-up or feedback modal is already active or very recent,
    // suppress for the entire lifetime of this summary screen (do not fire after dismissal).
    const initialState = useAppStore.getState();
    if (
      isLevelUpCurrentlySuppressed() ||
      initialState.activeStreakMoment !== null ||
      initialState.feedbackModalOpen ||
      initialState.feedbackSubmittedThisSession ||
      !isFocusedRef.current ||
      AppState.currentState !== "active"
    ) {
      suppressedRef.current = true;
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cancelAndSuppress = () => {
      suppressedRef.current = true;
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const unsubscribeStore = useAppStore.subscribe((state) => {
      if (
        state.showLevelUpModal ||
        state.pendingLevelUp !== null ||
        state.activeStreakMoment !== null ||
        state.feedbackModalOpen ||
        state.feedbackSubmittedThisSession
      ) {
        cancelAndSuppress();
      }
    });

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") {
        cancelAndSuppress();
      }
    });

    const unsubscribeFocus =
      typeof navigation?.addListener === "function"
        ? navigation.addListener("focus", () => {
            isFocusedRef.current = true;
          })
        : undefined;
    const unsubscribeBlur =
      typeof navigation?.addListener === "function"
        ? navigation.addListener("blur", () => {
            isFocusedRef.current = false;
            cancelAndSuppress();
          })
        : undefined;

    timer = setTimeout(() => {
      timer = null;
      if (cancelled || suppressedRef.current || attemptedRef.current) {
        return;
      }
      attemptedRef.current = true;
      void maybeRequestStoreReview(
        moment,
        () => cancelled || suppressedRef.current || !isFocusedRef.current
      );
    }, STORE_REVIEW_PROMPT_DELAY_MS);

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      unsubscribeStore();
      appStateSub.remove();
      unsubscribeFocus?.();
      unsubscribeBlur?.();
    };
  }, [eligible, moment, navigation]);
}
