import type { PropsWithChildren } from "react";
import { StyleSheet } from "react-native";
import Svg, { Ellipse, G, Path } from "react-native-svg";
import type { SuryoyeTheme } from "@/theme/colors";
import { BRANCH_STAGE, type BranchLeaf, type BranchOlive } from "./oliveBranchModel";
import { leafPaths } from "./OliveFigure";

const STAGE_BOX = `0 0 ${BRANCH_STAGE.width} ${BRANCH_STAGE.height}`;

/** One layer of the drawing, as large as the whole scene. */
export function Stage({ scale, children }: PropsWithChildren<{ scale: number }>) {
  return (
    <Svg
      width={BRANCH_STAGE.width * scale}
      height={BRANCH_STAGE.height * scale}
      viewBox={STAGE_BOX}
      style={styles.stage}
    >
      {children}
    </Svg>
  );
}

export function LeafShape({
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

export function OliveShape({ olive, theme }: { olive: BranchOlive; theme: SuryoyeTheme }) {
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

const styles = StyleSheet.create({
  stage: { position: "absolute" },
});
