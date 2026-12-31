import { useEffect, useRef } from "react";
import {
  cancelAnimation,
  type SharedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

export type MotionStep = readonly [value: number, durationMs: number];

/**
 * Plays `steps` once when `selected` turns true, not when it already is on mount. Losing the
 * selection and reduced motion go straight to `rest`. Keep `steps` outside the component.
 */
export function useSelectionMotion(
  selected: boolean,
  rest: number,
  steps: readonly MotionStep[],
  delayMs = 0
): SharedValue<number> {
  const reducedMotion = useReducedMotion();
  const wasSelected = useRef(selected);
  const motion = useSharedValue(rest);

  useEffect(() => {
    if (selected !== wasSelected.current) {
      cancelAnimation(motion);
      if (selected && !reducedMotion) {
        const sequence = withSequence(
          ...steps.map(([value, duration]) => withTiming(value, { duration }))
        );
        motion.set(delayMs > 0 ? withDelay(delayMs, sequence) : sequence);
      } else {
        motion.set(rest);
      }
    }
    wasSelected.current = selected;
  }, [delayMs, motion, reducedMotion, rest, selected, steps]);

  useEffect(() => () => cancelAnimation(motion), [motion]);

  return motion;
}
