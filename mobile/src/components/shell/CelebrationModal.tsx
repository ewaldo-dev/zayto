import React, { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  type LayoutChangeEvent,
  Modal,
  type ModalProps,
  Platform,
  StyleSheet,
  View,
} from "react-native";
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
 * The insets come from the app, as the modal covers the same screen: a provider of its own reports
 * the navigation bar only after the first frame.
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
          <View testID="modal-stage" style={styles.stage} onLayout={onLayout}>
            {isMeasured ? children : null}
          </View>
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

const styles = StyleSheet.create({
  stage: { flex: 1 },
});
