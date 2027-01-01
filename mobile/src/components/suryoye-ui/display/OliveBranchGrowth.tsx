import React, { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Ellipse, G, Path } from "react-native-svg";
import { type SuryoyeTheme, useSuryoyeTheme } from "@/theme/colors";
import {
  BRANCH_MASCOT,
  BRANCH_STAGE,
  BRANCH_SUN,
  BRANCH_TIP,
  type BranchLeaf,
  type BranchOlive,
  drawBranch,
  NEW_LEAF,
  OLD_BRANCH,
  resolveBranchBurst,
  resolveMascotTimeline,
  resolveStreakTimeline,
  type StreakGrowthKind,
  type StreakTimeline,
} from "./oliveBranchModel";
import { OliveBurst } from "./OliveBurst";
import { leafPaths, OliveFigure, useOliveClock } from "./OliveFigure";
import { type OliveTrack, sampleTrack } from "./oliveTimelineModel";

/** `OliveFigure` stands this many px under the center of its parent. */
const FIGURE_GROUND = 37;
/** The older leaves unfold in this many steps from the base to the tip. */
const LEAF_GROUPS = 4;
const STAGE_BOX = `0 0 ${BRANCH_STAGE.width} ${BRANCH_STAGE.height}`;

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

interface LayerProps {
  clock: SharedValue<number>;
  tracks: StreakTimeline["tracks"];
  scale: number;
  theme: SuryoyeTheme;
}

function Stage({ scale, children }: React.PropsWithChildren<{ scale: number }>) {
  return (
    <Svg
      width={BRANCH_STAGE.width * scale}
      height={BRANCH_STAGE.height * scale}
      viewBox={STAGE_BOX}
      style={styles.layer}
    >
      {children}
    </Svg>
  );
}

function LeafShape({
  leaf: { x, y, angle, length, halfWidth },
  fill,
  lowerFill,
  testID,
}: {
  leaf: BranchLeaf;
  fill: string;
  lowerFill: string;
  testID?: string;
}) {
  const { leaf, lowerHalf } = leafPaths(length, halfWidth);
  return (
    <G testID={testID} transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Path d={leaf} fill={fill} />
      <Path d={lowerHalf} fill={lowerFill} />
    </G>
  );
}

function OliveShape({ olive, theme }: { olive: BranchOlive; theme: SuryoyeTheme }) {
  const { x, y, stalk, scale, tilt } = olive;
  return (
    <>
      <Path
        d={stalk}
        stroke={theme.oliveIndicator}
        strokeWidth={1.9}
        strokeLinecap="round"
        fill="none"
      />
      <G testID="branch-olive" transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
        <Ellipse
          rx={30}
          ry={37}
          fill={theme.oliveFruit}
          stroke={theme.oliveIndicator}
          strokeWidth={1.5 / scale}
        />
        <Path
          d="M18.6 -29 A30 37 0 0 1 -15 32 A37.5 44.4 0 0 0 18.6 -29 Z"
          fill={theme.oliveFruitShade}
        />
        <Path
          d="M-14 -18.5 C-18.5 -11 -19 -4.5 -18 1"
          stroke={theme.onSolid}
          strokeWidth={7.8}
          strokeLinecap="round"
          fill="none"
          opacity={0.78}
        />
      </G>
    </>
  );
}

function Sun({ clock, tracks, scale, theme }: LayerProps) {
  const radius = BRANCH_SUN.radius * scale;
  const place = {
    left: BRANCH_SUN.x * scale - radius,
    top: BRANCH_SUN.y * scale - radius,
    width: 2 * radius,
    height: 2 * radius,
    borderRadius: radius,
  };
  const rise = useAnimatedStyle(() => ({
    opacity: sampleTrack(tracks.sunOpacity, clock.value),
    transform: [{ translateY: sampleTrack(tracks.sunRise, clock.value) * scale }],
  }));
  // One ring of light leaves the sun when the leaf opens.
  const shine = useAnimatedStyle(() => {
    const progress = sampleTrack(tracks.glow, clock.value);
    return {
      opacity: progress === 0 ? 0 : 0.5 * (1 - progress),
      transform: [{ scale: 0.98 + 0.3 * progress }],
    };
  });
  return (
    <>
      <Animated.View
        style={[styles.layer, place, { borderWidth: 3, borderColor: theme.saffron }, shine]}
      />
      <Animated.View
        testID="branch-sun"
        style={[styles.layer, place, { backgroundColor: theme.saffron }, rise]}
      />
    </>
  );
}

/** Unfolds from the stem; the group nearest to the base goes first. */
function LeafGroup({
  leaves,
  order,
  clock,
  tracks,
  scale,
  theme,
}: LayerProps & { leaves: readonly BranchLeaf[]; order: number }) {
  const middle = leaves[Math.floor(leaves.length / 2)];
  const unfold = useAnimatedStyle(() => {
    const progress = sampleTrack(tracks.older, clock.value);
    const own = Math.min(1, Math.max(0, progress * 1.9 - order * 0.3));
    return { transform: [{ scale: 1 - Math.pow(1 - own, 3) }] };
  });
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { transformOrigin: [middle.x * scale, middle.y * scale, 0] },
        unfold,
      ]}
    >
      <Stage scale={scale}>
        {leaves.map((leaf) => (
          <LeafShape
            key={leaf.angle}
            testID="branch-leaf"
            leaf={leaf}
            fill={theme.oliveIndicator}
            lowerFill={theme.railCompleted}
          />
        ))}
      </Stage>
    </Animated.View>
  );
}

const OldBranch = memo(function OldBranch({ scale }: { scale: number }) {
  const { archStroke } = useSuryoyeTheme();
  return (
    <View testID="branch-old" style={StyleSheet.absoluteFill}>
      <Stage scale={scale}>
        <Path d={OLD_BRANCH.stem} fill={archStroke} />
        {OLD_BRANCH.leaves.map((leaf) => (
          <LeafShape
            key={leaf.angle}
            testID="branch-old-leaf"
            leaf={leaf}
            fill={archStroke}
            lowerFill={archStroke}
          />
        ))}
      </Stage>
    </View>
  );
});

/** Bud and leaf of today share the tip of the branch. */
function Tip({ angle, clock, tracks, scale, theme }: LayerProps & { angle: number }) {
  const tip = { transformOrigin: [BRANCH_TIP[0] * scale, BRANCH_TIP[1] * scale, 0] };
  const open = useAnimatedStyle(() => ({
    transform: [{ scale: sampleTrack(tracks.leaf, clock.value) }],
  }));
  const swell = useAnimatedStyle(() => ({
    transform: [{ scale: sampleTrack(tracks.bud, clock.value) }],
  }));
  return (
    <>
      <Animated.View testID="branch-new-leaf" style={[StyleSheet.absoluteFill, tip, open]}>
        <Stage scale={scale}>
          <LeafShape leaf={NEW_LEAF} fill={theme.oliveIndicator} lowerFill={theme.oliveFruit} />
        </Stage>
      </Animated.View>
      <Animated.View testID="branch-bud" style={[StyleSheet.absoluteFill, tip, swell]}>
        <Stage scale={scale}>
          <G transform={`translate(${BRANCH_TIP[0]} ${BRANCH_TIP[1]}) rotate(${angle})`}>
            <Path
              d="M-5 0 C-3 -6.4 4 -6.6 9 0 C4 6.6 -3 6.4 -5 0 Z"
              fill={theme.oliveFruit}
              stroke={theme.oliveIndicator}
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
          </G>
        </Stage>
      </Animated.View>
    </>
  );
}

function Branch({
  days,
  isOnGround,
  ...layer
}: LayerProps & { days: number; isOnGround: boolean }) {
  const { clock, tracks, scale, theme } = layer;
  const { base, stem, leaves, olives, tipAngle } = useMemo(() => drawBranch(days), [days]);
  const groupSize = Math.max(1, Math.ceil(leaves.length / LEAF_GROUPS));
  const groups = Array.from({ length: Math.ceil(leaves.length / groupSize) }, (_, order) =>
    leaves.slice(order * groupSize, (order + 1) * groupSize)
  );
  const grow = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${sampleTrack(tracks.branchSway, clock.value)}deg` },
      { scale: sampleTrack(tracks.stem, clock.value) },
    ],
  }));
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { transformOrigin: [base[0] * scale, base[1] * scale, 0] },
        grow,
      ]}
    >
      {groups.map((group, order) => (
        <LeafGroup key={order} leaves={group} order={order} {...layer} />
      ))}
      <Stage scale={scale}>
        {isOnGround ? (
          <Ellipse cx={base[0]} cy={base[1]} rx={17} ry={3.4} fill={theme.archStroke} />
        ) : null}
        <Path d={stem} fill={theme.oliveIndicator} />
        {olives.map((olive) => (
          <OliveShape key={olive.stalk} olive={olive} theme={theme} />
        ))}
      </Stage>
      <Tip angle={tipAngle} {...layer} />
    </Animated.View>
  );
}

/** A point in the scene without size; what stands on it can fade. */
function Spot({
  clock,
  track,
  place,
  children,
}: React.PropsWithChildren<{
  clock: SharedValue<number>;
  track: OliveTrack;
  place: { left: number; top: number };
}>) {
  const fade = useAnimatedStyle(() => ({ opacity: sampleTrack(track, clock.value) }));
  return <Animated.View style={[styles.spot, place, fade]}>{children}</Animated.View>;
}

export interface OliveBranchGrowthProps {
  clock: SharedValue<number>;
  kind: StreakGrowthKind;
  /** Days in the streak; each one is a leaf until the branch is full. */
  days: number;
  /** The olive laughs and leaves fly only when the session went well. */
  isEarned: boolean;
  height: number;
}

/** Olive branch in front of a rising sun; the olive touches the bud and today's leaf opens. */
export const OliveBranchGrowth: React.FC<OliveBranchGrowthProps> = ({
  clock,
  kind,
  days,
  isEarned,
  height,
}) => {
  const theme = useSuryoyeTheme();
  const scale = height / BRANCH_STAGE.height;
  const { tracks } = resolveStreakTimeline(kind);
  const mascot = useMemo(() => resolveMascotTimeline(kind, isEarned), [kind, isEarned]);
  const layer = { clock, tracks, scale, theme };
  const tip = { left: BRANCH_TIP[0] * scale, top: BRANCH_TIP[1] * scale };
  const ground = {
    left: BRANCH_MASCOT.x * scale,
    top: BRANCH_MASCOT.groundY * scale - FIGURE_GROUND,
  };

  return (
    <View
      testID="olive-branch"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: BRANCH_STAGE.width * scale, height }}
    >
      <Sun {...layer} />
      {kind === "return" ? <OldBranch scale={scale} /> : null}
      <Branch days={days} isOnGround={kind !== "return"} {...layer} />
      <Spot clock={clock} track={tracks.mascot} place={ground}>
        <OliveFigure
          clock={clock}
          timeline={mascot}
          size={BRANCH_MASCOT.size * scale}
          place="disc"
          theme={theme}
        />
      </Spot>
      {isEarned ? (
        <Spot clock={clock} track={tracks.burst} place={tip}>
          <View style={[styles.spot, { transform: [{ scale }] }]}>
            <OliveBurst
              burst={resolveBranchBurst(kind)}
              clock={clock}
              theme={theme}
              pieceTestID="branch-flying-leaf"
            />
          </View>
        </Spot>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  layer: { position: "absolute" },
  spot: { position: "absolute", width: 0, height: 0 },
});
