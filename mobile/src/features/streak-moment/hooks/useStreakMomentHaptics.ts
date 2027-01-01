import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { type SharedValue, useAnimatedReaction, useReducedMotion } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { type StreakHapticKind, triggerStreakHaptic } from "@/core/utils/hapticsUtils";
import { resolveStillCue, resolveStreakHapticScore, takeDueCue } from "../model/streakHapticScore";
import type { StreakMomentKind } from "../model/streakMomentModel";

/** Pulses on the clock of the animation. Nothing plays after the screen closed or lost the app. */
export function useStreakMomentHaptics(clock: SharedValue<number>, kind: StreakMomentKind): void {
  const isStill = useReducedMotion();
  const isLiveRef = useRef(false);
  const score = resolveStreakHapticScore(kind);

  // A pulse can still be on its way from the UI thread when the screen closes.
  const play = useCallback((cue: StreakHapticKind) => {
    if (isLiveRef.current) triggerStreakHaptic(cue);
  }, []);

  useEffect(() => {
    isLiveRef.current = true;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") isLiveRef.current = false;
    });
    return () => {
      isLiveRef.current = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (isStill) play(resolveStillCue(kind));
  }, [isStill, kind, play]);

  useAnimatedReaction(
    () => clock.value,
    (current, previous) => {
      const cue = takeDueCue(score, previous, current);
      if (cue) scheduleOnRN(play, cue);
    }
  );
}
