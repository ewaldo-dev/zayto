import React, { useEffect, useState } from "react";
import { Modal, type ModalProps, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StreakMomentView } from "@/features/streak-moment/components/StreakMomentView";
import { closeLevelUp } from "@/features/streak-moment/engine/streakMomentEngine";
import { useArriveFromSession } from "@/features/streak-moment/hooks/useArriveFromSession";
import { useLeaveStreakMoment } from "@/features/streak-moment/hooks/useLeaveStreakMoment";
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { LevelUpView } from "./LevelUpView";

type BarStyle = "light" | "dark";

/**
 * An Android dialog copies the color of the status bar icons once, when it opens, because the
 * keyboard library recolors only the window below it. So there the modal opens one tick after the
 * icons changed, and opens again when they have to change. iOS colors them for the whole app.
 */
function FullScreenModal({
  barStyle,
  children,
  ...modalProps
}: Pick<ModalProps, "testID" | "onRequestClose" | "children"> & { barStyle: BarStyle }) {
  const [appliedStyle, setAppliedStyle] = useState<BarStyle | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setAppliedStyle(barStyle), 0);
    return () => clearTimeout(timer);
  }, [barStyle]);
  const isReady = Platform.OS !== "android" || appliedStyle === barStyle;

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
          {...modalProps}
        >
          <SafeAreaProvider>{children}</SafeAreaProvider>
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
  const leaveStreakMoment = useLeaveStreakMoment(moment);

  if (!levelUp && !moment) return null;

  return (
    <FullScreenModal
      testID={levelUp ? "level-up-modal" : "streak-moment-modal"}
      barStyle={levelUp || theme.isDark ? "light" : "dark"}
      onRequestClose={levelUp ? closeLevelUp : leaveStreakMoment}
    >
      {levelUp ? (
        <LevelUpView toLevel={levelUp.toLevel} tier={levelUp.tier} onContinue={closeLevelUp} />
      ) : moment ? (
        <StreakMomentView moment={moment} onLeave={leaveStreakMoment} />
      ) : null}
    </FullScreenModal>
  );
};
