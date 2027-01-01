import React, { useEffect, useRef, useState } from "react";
import { Dimensions, type LayoutChangeEvent, Modal, type ModalProps, Platform } from "react-native";
import {
  type EdgeInsets,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { StreakMomentView } from "@/features/streak-moment/components/StreakMomentView";
import { closeLevelUp } from "@/features/streak-moment/engine/streakMomentEngine";
import { useArriveFromSession } from "@/features/streak-moment/hooks/useArriveFromSession";
import { useLeaveStreakMoment } from "@/features/streak-moment/hooks/useLeaveStreakMoment";
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { LevelUpView } from "./LevelUpView";

type BarStyle = "light" | "dark";

/** The content never waits longer than this for the full height. */
const MEASURE_TIMEOUT_MS = 250;

/**
 * React Native lays an Android modal out without the height of the system bars first, and a moment
 * later at its real size. Content, clock, and haptics start only then, so nothing jumps.
 * `opening` names the native modal: another one is measured again.
 */
function useFullHeight(opening: BarStyle | null) {
  const [measured, setMeasured] = useState<BarStyle | null>(null);
  const hasFirstSizeRef = useRef(false);
  useEffect(() => {
    hasFirstSizeRef.current = false;
    if (!opening) return;
    const timer = setTimeout(() => setMeasured(opening), MEASURE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [opening]);

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const isFull = nativeEvent.layout.height >= Dimensions.get("screen").height - 1;
    // In split screen the modal stays smaller, and its second size is the real one.
    if (isFull || hasFirstSizeRef.current) setMeasured(opening);
    hasFirstSizeRef.current = true;
  };
  return { isMeasured: Platform.OS !== "android" || measured === opening, onLayout };
}

/**
 * Gives the content the largest inset per side of the app and the modal. The modal reports the
 * navigation bar only after the first frame, so the button would jump with its insets alone. On
 * some phones the app reports no bar at all, while the modal does run behind it.
 */
const LargestInsets: React.FC<React.PropsWithChildren<{ app: EdgeInsets }>> = ({
  app,
  children,
}) => {
  const modal = useSafeAreaInsets();
  const insets = {
    top: Math.max(app.top, modal.top),
    right: Math.max(app.right, modal.right),
    bottom: Math.max(app.bottom, modal.bottom),
    left: Math.max(app.left, modal.left),
  };
  return (
    <SafeAreaInsetsContext.Provider value={insets}>{children}</SafeAreaInsetsContext.Provider>
  );
};

/**
 * An Android dialog copies the color of the status bar icons once, when it opens, because the
 * keyboard library recolors only the window below it. So there the modal opens one tick after the
 * icons changed, and opens again when they have to change. iOS colors them for the whole app.
 */
function FullScreenModal({
  barStyle,
  children,
  onRequestClose,
  ...modalProps
}: Pick<ModalProps, "testID" | "onRequestClose" | "children"> & { barStyle: BarStyle }) {
  const appInsets = useSafeAreaInsets();
  const [appliedStyle, setAppliedStyle] = useState<BarStyle | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setAppliedStyle(barStyle), 0);
    return () => clearTimeout(timer);
  }, [barStyle]);
  const isReady = Platform.OS !== "android" || appliedStyle === barStyle;
  const { isMeasured, onLayout } = useFullHeight(isReady ? barStyle : null);

  return (
    <>
      <StatusBar style={barStyle} animated />
      {isReady ? (
        <Modal
          visible
          transparent
          animationType="none"
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={(event) => (isMeasured ? onRequestClose?.(event) : undefined)}
          {...modalProps}
        >
          <SafeAreaProvider onLayout={onLayout}>
            <LargestInsets app={appInsets}>{isMeasured ? children : null}</LargestInsets>
          </SafeAreaProvider>
        </Modal>
      ) : null}
    </>
  );
}

/**
 * What comes over a result, or after leaving a session halfway: a new level, then the streak
 * screen. On iOS they share one native modal and only its content changes, because iOS can refuse
 * a second modal while the first one closes.
 */
export const CelebrationModal: React.FC = () => {
  const theme = useSuryoyeTheme();
  const levelUp = useAppStore((s) => (s.showLevelUpModal ? s.pendingLevelUp : null));
  const moment = useAppStore((s) => s.activeStreakMoment);
  useArriveFromSession();
  const { onShown, leave } = useLeaveStreakMoment(moment);

  if (!levelUp && !moment) return null;

  return (
    <FullScreenModal
      testID={levelUp ? "level-up-modal" : "streak-moment-modal"}
      barStyle={levelUp || theme.isDark ? "light" : "dark"}
      onRequestClose={levelUp ? closeLevelUp : leave}
    >
      {levelUp ? (
        <LevelUpView toLevel={levelUp.toLevel} tier={levelUp.tier} onContinue={closeLevelUp} />
      ) : moment ? (
        <StreakMomentView moment={moment} onShown={onShown} onLeave={leave} />
      ) : null}
    </FullScreenModal>
  );
};
