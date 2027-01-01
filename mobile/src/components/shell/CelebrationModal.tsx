import React from "react";
import { Modal } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StreakMomentView } from "@/features/streak-moment/components/StreakMomentView";
import { closeLevelUp } from "@/features/streak-moment/engine/streakMomentEngine";
import { useArriveFromSession } from "@/features/streak-moment/hooks/useArriveFromSession";
import { useLeaveStreakMoment } from "@/features/streak-moment/hooks/useLeaveStreakMoment";
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { LevelUpView } from "./LevelUpView";

/**
 * What comes over a result, or after leaving a session halfway: a new level, then the streak screen. They share one native modal and
 * only its content changes, because iOS can refuse a second modal while the first one closes.
 */
export const CelebrationModal: React.FC = () => {
  const theme = useSuryoyeTheme();
  const levelUp = useAppStore((s) => (s.showLevelUpModal ? s.pendingLevelUp : null));
  const moment = useAppStore((s) => s.activeStreakMoment);
  useArriveFromSession();
  const leaveStreakMoment = useLeaveStreakMoment(moment);

  if (!levelUp && !moment) return null;

  return (
    <Modal
      testID={levelUp ? "level-up-modal" : "streak-moment-modal"}
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={levelUp ? closeLevelUp : leaveStreakMoment}
    >
      <StatusBar style={levelUp || theme.isDark ? "light" : "dark"} animated />
      <SafeAreaProvider>
        {levelUp ? (
          <LevelUpView toLevel={levelUp.toLevel} tier={levelUp.tier} onContinue={closeLevelUp} />
        ) : moment ? (
          <StreakMomentView moment={moment} onLeave={leaveStreakMoment} />
        ) : null}
      </SafeAreaProvider>
    </Modal>
  );
};
