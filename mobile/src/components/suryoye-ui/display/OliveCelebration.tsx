import React from "react";
import { StyleSheet, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { OliveBurst } from "./OliveBurst";
import { OliveFigure, type OlivePlayback, useOliveClock } from "./OliveFigure";
import { OliveSeal } from "./OliveSeal";
import {
  GOAL_BURST,
  type OliveTimelineName,
  resolveBurstRise,
  resolveOliveTimeline,
} from "./oliveTimelineModel";

export type { OlivePlayback } from "./OliveFigure";

export interface OliveCelebrationProps {
  timeline: Exclude<OliveTimelineName, "peek">;
  playback: OlivePlayback;
  /** Width of the olive in px. */
  size: number;
}

/**
 * The olive of a finished session, for the `icon` slot of `ResultHero`. It lies over the badge
 * without taking space, so the title and the buttons stay where they are.
 */
export const OliveCelebration: React.FC<OliveCelebrationProps> = ({ timeline, playback, size }) => {
  const theme = useSuryoyeTheme();
  const motion = resolveOliveTimeline(timeline, size);
  const clock = useOliveClock(motion.duration, playback);

  return (
    <View testID="olive-celebration" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {timeline === "leap" ? (
        <OliveBurst burst={GOAL_BURST} clock={clock} rise={resolveBurstRise(size)} theme={theme} />
      ) : null}
      {timeline === "stamp" ? <OliveSeal clock={clock} theme={theme} /> : null}
      <OliveFigure clock={clock} timeline={motion} size={size} place="disc" theme={theme} />
    </View>
  );
};
