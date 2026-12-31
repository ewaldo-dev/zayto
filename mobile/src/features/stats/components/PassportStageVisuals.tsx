import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { CircularProgressRing } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";

export const PassportSealSvg: React.FC<{ size?: number }> = ({ size = 32 }) => {
  const theme = useSuryoyeTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Circle
        cx={18}
        cy={18}
        r={16}
        fill={theme.oliveSoft}
        stroke={theme.olive}
        strokeWidth={1.6}
      />
      <Circle
        cx={18}
        cy={18}
        r={12.5}
        fill="none"
        stroke={theme.olive}
        strokeWidth={1}
        strokeDasharray="2.5 2.5"
        opacity={0.75}
      />
      <Path
        d="M12.5 18.5 L16.2 22.2 L23.8 14.2"
        stroke={theme.olive}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};

export const ActiveProgressRingSvg: React.FC<{ ratio: number }> = ({ ratio }) => {
  const theme = useSuryoyeTheme();
  const safePct = Number.isFinite(ratio) ? Math.max(0, Math.min(100, ratio * 100)) : 0;
  return (
    <CircularProgressRing
      progressPct={safePct}
      size={32}
      strokeWidth={2.8}
      trackColor={theme.primarySoft}
      fillColor={theme.primaryIndicator}
    >
      <View style={[styles.activeRingDot, { backgroundColor: theme.primaryIndicator }]} />
    </CircularProgressRing>
  );
};

const styles = StyleSheet.create({
  activeRingDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});
