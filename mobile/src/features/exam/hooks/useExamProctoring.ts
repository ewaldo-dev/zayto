import { useEffect, useRef, useState } from "react";
import {
  AppState,
  AppStateStatus,
  BackHandler,
  Dimensions,
  Keyboard,
  Platform,
  ScaledSize,
} from "react-native";
import { useNavigation } from "expo-router";

export interface WindowDims {
  width: number;
  height: number;
}

export type WindowResizeKind = "rotation" | "split_immediate" | "split_grace" | "normal";

const ROTATION_DIM_TOLERANCE_DP = 60;
const SCREEN_INSET_TOLERANCE_DP = 100;
const WIDTH_CHANGE_THRESHOLD_DP = 40;
const HEIGHT_SHRINK_RATIO = 0.75;

/**
 * Classifies a window size change during an active exam so legitimate
 * 90-degree device rotations (even with an open Android adjustResize keyboard)
 * are accepted while split-screen shrinks trigger proctoring.
 */
export function classifyWindowResize(
  init: WindowDims,
  next: WindowDims,
  kbOpen: boolean,
  screen?: WindowDims
): WindowResizeKind {
  const widthChanged = Math.abs(next.width - init.width) > WIDTH_CHANGE_THRESHOLD_DP;
  const hasScreen = Boolean(screen && screen.width > 0 && screen.height > 0);

  if (hasScreen && screen) {
    const matchesScreenWidth = Math.abs(next.width - screen.width) <= SCREEN_INSET_TOLERANCE_DP;
    const isSwappedFullscreen =
      !kbOpen &&
      Math.abs(next.width - screen.height) <= SCREEN_INSET_TOLERANCE_DP &&
      Math.abs(next.height - screen.width) <= SCREEN_INSET_TOLERANCE_DP;

    if (matchesScreenWidth || isSwappedFullscreen) {
      if (widthChanged) {
        return "rotation";
      }
      const expectedHeight = matchesScreenWidth ? screen.height : screen.width;
      if (!kbOpen && next.height < expectedHeight * HEIGHT_SHRINK_RATIO) {
        return "split_grace";
      }
      return "normal";
    }

    // Fallback when screen dims temporarily lag behind a rotation with keyboard open.
    if (
      widthChanged &&
      next.width > screen.width + SCREEN_INSET_TOLERANCE_DP &&
      Math.abs(next.width - screen.height) <= SCREEN_INSET_TOLERANCE_DP
    ) {
      return "rotation";
    }

    if (widthChanged || next.width < screen.width - SCREEN_INSET_TOLERANCE_DP) {
      return "split_immediate";
    }

    if (!kbOpen && next.height < screen.height * HEIGHT_SHRINK_RATIO) {
      return "split_grace";
    }
    return "normal";
  }

  const initMax = Math.max(init.width, init.height);
  const initMin = Math.min(init.width, init.height);
  const nextMax = Math.max(next.width, next.height);
  const nextMin = Math.min(next.width, next.height);
  const isRotation =
    widthChanged &&
    Math.abs(nextMax - initMax) <= ROTATION_DIM_TOLERANCE_DP &&
    Math.abs(nextMin - initMin) <= ROTATION_DIM_TOLERANCE_DP;

  if (isRotation) {
    return "rotation";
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
  onShieldActivated?: () => void;
  onShieldDismissed?: () => void;
  onInitialSplitBlocked?: () => void;
}

/**
 * Manages all anti-cheat proctoring guards during an active exam:
 * - iOS swipe-back gesture lock while active (paired with safe route defaults)
 * - AppState privacy blur-shield + background switch detection
 * - Initial and live split-screen detection with 350ms grace window & Keyboard.metrics()
 * - Legitimate 90-degree rotation allowance for tablets and foldables
 * - Android BackHandler lock
 * - Stable callback refs so native listeners only bind/unbind when `active` changes
 */
export function useExamProctoring({
  active,
  onReplaceCurrentQuestion,
  onBackgroundStrike,
  onConfirmAbort,
  onShieldActivated,
  onShieldDismissed,
  onInitialSplitBlocked,
}: UseExamProctoringParams) {
  const navigation = useNavigation();
  const initialDimsRef = useRef<WindowDims | null>(null);
  const keyboardVisibleRef = useRef(false);
  const splitGraceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const splitReplacedRef = useRef(false);
  const splitBlockedRef = useRef(false);
  const privacyShieldedRef = useRef(false);

  const callbacksRef = useRef({
    onReplaceCurrentQuestion,
    onBackgroundStrike,
    onConfirmAbort,
    onShieldActivated,
    onShieldDismissed,
    onInitialSplitBlocked,
  });

  useEffect(() => {
    callbacksRef.current = {
      onReplaceCurrentQuestion,
      onBackgroundStrike,
      onConfirmAbort,
      onShieldActivated,
      onShieldDismissed,
      onInitialSplitBlocked,
    };
  });

  const [isPrivacyShielded, setIsPrivacyShielded] = useState(false);
  const [isSplitScreenBlocked, setIsSplitScreenBlocked] = useState(false);
  const [prevActive, setPrevActive] = useState(active);

  if (prevActive !== active) {
    setPrevActive(active);
    if (!active) {
      setIsPrivacyShielded(false);
      setIsSplitScreenBlocked(false);
    }
  }

  useEffect(() => {
    if (Platform.OS !== "ios" || typeof navigation?.setOptions !== "function") {
      return;
    }
    navigation.setOptions({ gestureEnabled: !active });
    return () => {
      navigation.setOptions({ gestureEnabled: true });
    };
  }, [active, navigation]);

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
    if (!active) {
      initialDimsRef.current = null;
      splitReplacedRef.current = false;
      splitBlockedRef.current = false;
      privacyShieldedRef.current = false;
      return;
    }

    const currentWin = Dimensions.get("window");
    const currentScreen = Dimensions.get("screen");
    const hasInitialScreen = currentScreen.width > 0 && currentScreen.height > 0;

    const setSplitBlocked = (blocked: boolean) => {
      const wasBlocked = splitBlockedRef.current;
      splitBlockedRef.current = blocked;
      setIsSplitScreenBlocked(blocked);
      if (wasBlocked && !blocked && !privacyShieldedRef.current) {
        callbacksRef.current.onShieldDismissed?.();
      }
    };

    const triggerSplitBlock = () => {
      setSplitBlocked(true);
      callbacksRef.current.onShieldActivated?.();
      if (!splitReplacedRef.current) {
        splitReplacedRef.current = true;
        callbacksRef.current.onInitialSplitBlocked?.();
        callbacksRef.current.onReplaceCurrentQuestion(
          "Split-screen gedetecteerd. De huidige vraag is vervangen."
        );
      }
    };

    if (!initialDimsRef.current) {
      if (hasInitialScreen) {
        const kbOpen = keyboardVisibleRef.current || (Keyboard.metrics?.()?.height ?? 0) > 0;
        const initKind = classifyWindowResize(currentScreen, currentWin, kbOpen, currentScreen);
        if (initKind === "split_immediate") {
          initialDimsRef.current = { width: currentScreen.width, height: currentScreen.height };
          splitBlockedRef.current = true;
          setIsSplitScreenBlocked(true);
          callbacksRef.current.onShieldActivated?.();
          callbacksRef.current.onInitialSplitBlocked?.();
        } else if (initKind === "split_grace" && !kbOpen) {
          initialDimsRef.current = { width: currentScreen.width, height: currentScreen.height };
          splitGraceTimerRef.current = setTimeout(() => {
            const kbNow = keyboardVisibleRef.current || (Keyboard.metrics?.()?.height ?? 0) > 0;
            if (!kbNow) {
              splitBlockedRef.current = true;
              setIsSplitScreenBlocked(true);
              callbacksRef.current.onShieldActivated?.();
              callbacksRef.current.onInitialSplitBlocked?.();
            }
          }, 350);
        } else {
          initialDimsRef.current = { width: currentWin.width, height: currentWin.height };
        }
      } else {
        initialDimsRef.current = { width: currentWin.width, height: currentWin.height };
      }
    }

    const sub = Dimensions.addEventListener(
      "change",
      ({ window, screen }: { window: ScaledSize; screen: ScaledSize }) => {
        const init = initialDimsRef.current;
        if (!init) {
          initialDimsRef.current = { width: window.width, height: window.height };
          return;
        }

        const syncKbHeight = Keyboard.metrics?.()?.height ?? 0;
        const kbOpen = keyboardVisibleRef.current || syncKbHeight > 0;
        const resizeKind = classifyWindowResize(init, window, kbOpen, screen);

        if (splitGraceTimerRef.current) {
          clearTimeout(splitGraceTimerRef.current);
          splitGraceTimerRef.current = null;
        }

        if (resizeKind === "rotation") {
          const nextRefHeight =
            kbOpen && screen.width > 0 && Math.abs(window.width - screen.width) <= 100
              ? screen.height
              : window.height;
          initialDimsRef.current = { width: window.width, height: nextRefHeight };
          if (splitBlockedRef.current) {
            setSplitBlocked(false);
            splitReplacedRef.current = false;
          }
        } else if (resizeKind === "split_immediate") {
          triggerSplitBlock();
        } else if (resizeKind === "split_grace") {
          splitGraceTimerRef.current = setTimeout(() => {
            const kbNow = keyboardVisibleRef.current || (Keyboard.metrics?.()?.height ?? 0) > 0;
            if (!kbNow) {
              triggerSplitBlock();
            }
          }, 350);
        } else if (splitBlockedRef.current) {
          setSplitBlocked(false);
          splitReplacedRef.current = false;
        }
      }
    );

    return () => {
      sub.remove();
      if (splitGraceTimerRef.current) {
        clearTimeout(splitGraceTimerRef.current);
        splitGraceTimerRef.current = null;
      }
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === "inactive") {
        privacyShieldedRef.current = true;
        setIsPrivacyShielded(true);
        callbacksRef.current.onShieldActivated?.();
      } else if (nextState === "background") {
        privacyShieldedRef.current = true;
        setIsPrivacyShielded(true);
        callbacksRef.current.onShieldActivated?.();
        callbacksRef.current.onBackgroundStrike();
      } else if (nextState === "active") {
        const wasShielded = privacyShieldedRef.current;
        privacyShieldedRef.current = false;
        setIsPrivacyShielded(false);
        if (wasShielded && !splitBlockedRef.current) {
          callbacksRef.current.onShieldDismissed?.();
        }
      }
    };
    const sub = AppState.addEventListener("change", handleAppStateChange);
    return () => sub.remove();
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      callbacksRef.current.onConfirmAbort();
      return true;
    });
    return () => sub.remove();
  }, [active]);

  return {
    isPrivacyShielded: active && isPrivacyShielded,
    isSplitScreenBlocked: active && isSplitScreenBlocked,
  };
}
