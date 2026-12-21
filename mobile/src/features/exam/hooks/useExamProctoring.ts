import { useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus, BackHandler, Keyboard, useWindowDimensions } from "react-native";

export interface WindowDims {
  width: number;
  height: number;
}

export type WindowResizeKind =
  "rotation" | "ignore_keyboard" | "split_immediate" | "split_grace" | "normal";

const ROTATION_DIM_TOLERANCE_DP = 60;
const WIDTH_CHANGE_THRESHOLD_DP = 40;
const HEIGHT_SHRINK_RATIO = 0.75;

/**
 * Classifies a window size change during an active exam so legitimate
 * 90-degree device rotations are accepted while split-screen shrinks trigger proctoring.
 */
export function classifyWindowResize(
  init: WindowDims,
  next: WindowDims,
  kbOpen: boolean
): WindowResizeKind {
  const widthChanged = Math.abs(next.width - init.width) > WIDTH_CHANGE_THRESHOLD_DP;
  const initMax = Math.max(init.width, init.height);
  const initMin = Math.min(init.width, init.height);
  const nextMax = Math.max(next.width, next.height);
  const nextMin = Math.min(next.width, next.height);
  const isRotation =
    widthChanged &&
    Math.abs(nextMax - initMax) <= ROTATION_DIM_TOLERANCE_DP &&
    Math.abs(nextMin - initMin) <= ROTATION_DIM_TOLERANCE_DP;

  if (isRotation) {
    return kbOpen ? "ignore_keyboard" : "rotation";
  }
  if (widthChanged) {
    return "split_immediate";
  }
  if (!kbOpen && next.height < init.height * HEIGHT_SHRINK_RATIO) {
    return "split_grace";
  }
  return "normal";
}

interface UseExamProctoringParams {
  active: boolean;
  onReplaceCurrentQuestion: (reasonBanner: string) => void;
  onBackgroundStrike: () => void;
  onConfirmAbort: () => void;
}

/**
 * Manages all anti-cheat proctoring guards during an active exam:
 * - AppState privacy blur-shield + background switch detection
 * - Split-screen detection with 350ms grace window & RN 0.88 Keyboard.metrics()
 * - Legitimate 90-degree rotation allowance for tablets and foldables
 * - Android BackHandler lock
 */
export function useExamProctoring({
  active,
  onReplaceCurrentQuestion,
  onBackgroundStrike,
  onConfirmAbort,
}: UseExamProctoringParams) {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const initialDimsRef = useRef<WindowDims | null>(null);
  const keyboardVisibleRef = useRef(false);
  const splitGraceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const splitReplacedRef = useRef(false);

  const [isPrivacyShielded, setIsPrivacyShielded] = useState(false);
  const [isSplitScreenBlocked, setIsSplitScreenBlocked] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () => {
      keyboardVisibleRef.current = true;
      if (splitGraceTimerRef.current) {
        clearTimeout(splitGraceTimerRef.current);
        splitGraceTimerRef.current = null;
      }
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      keyboardVisibleRef.current = false;
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    if (!initialDimsRef.current) {
      initialDimsRef.current = { width: winWidth, height: winHeight };
      return;
    }

    const triggerSplitBlock = () => {
      setIsSplitScreenBlocked(true);
      if (!splitReplacedRef.current) {
        splitReplacedRef.current = true;
        onReplaceCurrentQuestion("Split-screen gedetecteerd. De huidige vraag is vervangen.");
      }
    };

    const syncKbHeight = Keyboard.metrics?.()?.height ?? 0;
    const kbOpen = keyboardVisibleRef.current || syncKbHeight > 0;
    const resizeKind = classifyWindowResize(
      initialDimsRef.current,
      { width: winWidth, height: winHeight },
      kbOpen
    );

    if (splitGraceTimerRef.current) {
      clearTimeout(splitGraceTimerRef.current);
      splitGraceTimerRef.current = null;
    }

    if (resizeKind === "rotation") {
      initialDimsRef.current = { width: winWidth, height: winHeight };
    } else if (resizeKind === "ignore_keyboard") {
      return;
    } else if (resizeKind === "split_immediate") {
      triggerSplitBlock();
    } else if (resizeKind === "split_grace") {
      splitGraceTimerRef.current = setTimeout(() => {
        const kbNow = keyboardVisibleRef.current || (Keyboard.metrics?.()?.height ?? 0) > 0;
        if (!kbNow) {
          triggerSplitBlock();
        }
      }, 350);
    } else if (isSplitScreenBlocked) {
      setIsSplitScreenBlocked(false);
      splitReplacedRef.current = false;
    }

    return () => {
      if (splitGraceTimerRef.current) {
        clearTimeout(splitGraceTimerRef.current);
        splitGraceTimerRef.current = null;
      }
    };
  }, [active, winWidth, winHeight, isSplitScreenBlocked, onReplaceCurrentQuestion]);

  useEffect(() => {
    if (!active) return;
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === "inactive") {
        setIsPrivacyShielded(true);
      } else if (nextState === "background") {
        setIsPrivacyShielded(true);
        onBackgroundStrike();
      } else if (nextState === "active") {
        setIsPrivacyShielded(false);
      }
    };
    const sub = AppState.addEventListener("change", handleAppStateChange);
    return () => sub.remove();
  }, [active, onBackgroundStrike]);

  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onConfirmAbort();
      return true;
    });
    return () => sub.remove();
  }, [active, onConfirmAbort]);

  return {
    isPrivacyShielded,
    isSplitScreenBlocked,
  };
}
