import { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { useOliveClock } from "./OliveFigure";
import { sampleTrack } from "./oliveTimelineModel";
import {
  resolveRippleStart,
  resolveStreakTimeline,
  sampleRipple,
  type StreakGrowthKind,
} from "./streakGrowthTimelines";

/** The clock of the streak screen, with the styles for the texts and the week row. */
export function useStreakGrowthMotion(kind: StreakGrowthKind) {
  const { duration, tracks } = resolveStreakTimeline(kind);
  const clock = useOliveClock(duration, "play");
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: sampleTrack(tracks.backdrop, clock.value),
  }));
  const numberStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sampleTrack(tracks.numberPop, clock.value) }],
  }));
  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sampleTrack(tracks.bubble, clock.value) }],
  }));
  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sampleTrack(tracks.row, clock.value) }],
  }));
  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sampleTrack(tracks.check, clock.value) }],
  }));
  const todayStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sampleTrack(tracks.todayPop, clock.value) }],
  }));
  return { clock, backdropStyle, numberStyle, bubbleStyle, rowStyle, checkStyle, todayStyle };
}

/** Slides one line of a rolling number: the old one leaves while the new one comes in. */
export function useNumberRollStyle(
  clock: SharedValue<number>,
  kind: StreakGrowthKind,
  line: { from: number; to: number }
) {
  const { number } = resolveStreakTimeline(kind).tracks;
  const { from, to } = line;
  return useAnimatedStyle(() => ({
    transform: [{ translateY: from + (to - from) * sampleTrack(number, clock.value) }],
  }));
}

/** Swells a circle of an earlier day, in turn from left to right. */
export function useDayRippleStyle(
  clock: SharedValue<number>,
  kind: StreakGrowthKind,
  daysBeforeToday: number
) {
  const start = resolveRippleStart(kind, daysBeforeToday);
  return useAnimatedStyle(() => ({
    transform: [{ scale: daysBeforeToday > 0 ? sampleRipple(start, clock.value) : 1 }],
  }));
}
