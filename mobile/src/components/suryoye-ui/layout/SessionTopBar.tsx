import React from "react";
import { StyleSheet, View } from "react-native";
import { ArrowLeft, X } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { PressableScale } from "../controls/PressableScale";
import { SmoothProgressBar } from "../display/SmoothProgressBar";

export interface SessionTopBarProps {
  progressPct: number;
  onClose: () => void;
  closeAccessibilityLabel?: string;
  closeIcon?: "close" | "back";
  rightSlot?: React.ReactNode;
  statusStrip?: React.ReactNode;
}

/**
 * Shared pure UI top bar for practice sessions (lesson, script lesson, alphabet practice,
 * and review). Guarantees >= 44x44pt close tap target and keeps `SmoothProgressBar`
 * full-width on 320dp screens by placing active mute/status pills in a wrapping `statusStrip`.
 */
export const SessionTopBar: React.FC<SessionTopBarProps> = ({
  progressPct,
  onClose,
  closeAccessibilityLabel = "Sessie sluiten",
  closeIcon = "close",
  rightSlot,
  statusStrip,
}) => {
  const theme = useSuryoyeTheme();
  const CloseIconComponent = closeIcon === "back" ? ArrowLeft : X;

  return (
    <View style={styles.wrapper}>
      <View style={styles.mainRow}>
        <PressableScale
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeAccessibilityLabel}
          style={styles.closeBtn}
        >
          <CloseIconComponent size={22} color={theme.textPrimary} strokeWidth={2.2} />
        </PressableScale>

        <View style={styles.progressWrap}>
          <SmoothProgressBar
            fullWidth
            progressPct={progressPct}
            trackColor={theme.borderStrong}
            fillColor={theme.primaryIndicator}
            height={8}
          />
        </View>

        {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
      </View>

      {statusStrip ? <View style={styles.statusStrip}>{statusStrip}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
    gap: 6,
  },
  mainRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  closeBtn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  progressWrap: {
    flex: 1,
    minWidth: 80,
    justifyContent: "center",
  },
  rightSlot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  statusStrip: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
});
