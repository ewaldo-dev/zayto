import React, { useCallback, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";

/** Measures where the active step is, scrolls to it once, and points the jump pill at it. */
export function useLearnPathScroll(
  scrollViewRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
) {
  const partYMapRef = useRef<Partial<Record<number, number>>>({});
  const activeInPartRef = useRef<{ partNumber: number; y: number; height: number } | null>(null);
  const scrollYRef = useRef(0);
  const viewportHeightRef = useRef(0);
  const hasAutoScrolledRef = useRef(false);
  const [jumpDirection, setJumpDirection] = useState<"up" | "down" | null>(null);

  const computeActiveAbsoluteRect = useCallback((): { y: number; height: number } | null => {
    const active = activeInPartRef.current;
    if (!active) return null;
    const partY = partYMapRef.current[active.partNumber];
    if (typeof partY !== "number") return null;
    return { y: partY + active.y, height: active.height };
  }, []);

  const updateJumpVisibility = useCallback(() => {
    const rect = computeActiveAbsoluteRect();
    const viewH = viewportHeightRef.current;
    if (!rect || viewH <= 0) {
      setJumpDirection(null);
      return;
    }
    const topEdge = scrollYRef.current;
    const bottomEdge = topEdge + viewH;
    const targetTop = rect.y;
    const targetBottom = rect.y + rect.height;

    if (targetBottom < topEdge + 24) {
      setJumpDirection("up");
    } else if (targetTop > bottomEdge - 48) {
      setJumpDirection("down");
    } else {
      setJumpDirection(null);
    }
  }, [computeActiveAbsoluteRect]);

  const tryPerformInitialAutoScroll = useCallback(() => {
    if (hasAutoScrolledRef.current) return;
    const rect = computeActiveAbsoluteRect();
    const viewH = viewportHeightRef.current;
    if (!rect || viewH <= 0) return;

    hasAutoScrolledRef.current = true;
    if (rect.y + rect.height > viewH - 40) {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, rect.y - 110),
        animated: true,
      });
    }
  }, [computeActiveAbsoluteRect, scrollViewRef]);

  const handleMeasurePartLayout = useCallback(
    (partNumber: number, y: number) => {
      partYMapRef.current[partNumber] = y;
      tryPerformInitialAutoScroll();
      updateJumpVisibility();
    },
    [tryPerformInitialAutoScroll, updateJumpVisibility]
  );

  const handleMeasureActiveInPart = useCallback(
    (partNumber: number, yRelativeToPart: number, height: number) => {
      activeInPartRef.current = { partNumber, y: yRelativeToPart, height };
      tryPerformInitialAutoScroll();
      updateJumpVisibility();
    },
    [tryPerformInitialAutoScroll, updateJumpVisibility]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollYRef.current = e.nativeEvent.contentOffset.y;
      viewportHeightRef.current = e.nativeEvent.layoutMeasurement.height;
      updateJumpVisibility();
    },
    [updateJumpVisibility]
  );

  const handleScrollViewportLayout = useCallback(
    (height: number) => {
      viewportHeightRef.current = height;
      tryPerformInitialAutoScroll();
      updateJumpVisibility();
    },
    [tryPerformInitialAutoScroll, updateJumpVisibility]
  );

  const handleJumpToActive = useCallback(() => {
    const rect = computeActiveAbsoluteRect();
    if (!rect) return;
    triggerSelectionHaptic();
    scrollViewRef.current?.scrollTo({
      y: Math.max(0, rect.y - 110),
      animated: true,
    });
  }, [computeActiveAbsoluteRect, scrollViewRef]);

  return {
    jumpDirection,
    handleMeasurePartLayout,
    handleMeasureActiveInPart,
    handleScroll,
    handleScrollViewportLayout,
    handleJumpToActive,
  };
}
