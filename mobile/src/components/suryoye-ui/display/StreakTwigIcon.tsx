import React from "react";
import Svg, { Ellipse, G, Path } from "react-native-svg";
import { useSuryoyeTheme } from "@/theme/colors";

export interface StreakTwigIconProps {
  /** Width and height in px. */
  size?: number;
  /** Practised today; otherwise the twig is a line drawing with a closed bud. */
  isActive?: boolean;
}

const BOX = 16;
const STEM = "M2.2 14.2 C4.2 10.8 7 8 10.6 6.2";
const LEAVES = [
  "M5.4 10.2 C2 9.6 1 6.6 1.8 3.4 C5 4.4 6.6 7 5.4 10.2 Z",
  "M9.2 6.9 C7.8 4.2 9 1.9 11.6 0.9 C12.9 3.4 12 5.9 9.2 6.9 Z",
] as const;

/** The streak in icon size: filled with an olive when today counts, open while it does not. */
export const StreakTwigIcon: React.FC<StreakTwigIconProps> = ({ size = 16, isActive = true }) => {
  const theme = useSuryoyeTheme();
  const line = isActive ? theme.oliveIndicator : theme.textMuted;
  return (
    <Svg
      testID={isActive ? "streak-twig-active" : "streak-twig-open"}
      width={size}
      height={size}
      viewBox={`0 0 ${BOX} ${BOX}`}
    >
      <Path d={STEM} stroke={line} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      {LEAVES.map((leaf) => (
        <Path
          key={leaf}
          testID="streak-twig-leaf"
          d={leaf}
          fill={isActive ? line : "none"}
          stroke={line}
          strokeWidth={isActive ? 0.6 : 1.3}
          strokeLinejoin="round"
        />
      ))}
      {isActive ? (
        <G transform="translate(11.4 11) rotate(-14)">
          <Ellipse
            testID="streak-twig-olive"
            rx={3.1}
            ry={3.9}
            fill={theme.oliveFruit}
            stroke={line}
            strokeWidth={1}
          />
        </G>
      ) : (
        <Path
          testID="streak-twig-bud"
          d="M10.4 6.3 C11 4.9 12.8 4.4 14.4 5 C14 6.8 12.2 7.6 10.4 6.3 Z"
          fill="none"
          stroke={line}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
};
