import React from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import type { SuryoyeTheme } from "@/theme/colors";
import { type OliveBurstData, pieceAt } from "./oliveTimelineModel";

interface OliveBurstProps {
  burst: OliveBurstData;
  clock: SharedValue<number>;
  /** Part of the full height that the pieces reach. */
  rise?: number;
  theme: SuryoyeTheme;
  pieceTestID?: string;
}

function OlivePieceView({
  burst,
  index,
  clock,
  rise,
  theme,
  pieceTestID = "olive-piece",
}: OliveBurstProps & { index: number }) {
  const [, , , size, , , , kind] = burst.pieces[index];
  const isOlive = kind === 2;
  const leafColor = [theme.oliveIndicator, theme.railCompleted, undefined, theme.saffron][kind];
  const height = isOlive ? size : size * 0.55;
  // A rounded View cannot be an ellipse, so an olive is a stretched circle.
  const stretch = isOlive ? 1.25 : 1;
  const move = useAnimatedStyle(() => {
    const place = pieceAt(burst, index, clock.value, rise);
    return {
      opacity: place.opacity,
      transform: [
        { translateX: place.x },
        { translateY: place.y },
        { rotate: `${place.rotate}deg` },
        { scaleY: stretch },
      ],
    };
  });
  return (
    <Animated.View
      testID={pieceTestID}
      style={[
        styles.piece,
        { width: size, height, marginLeft: -size / 2, marginTop: -height / 2 },
        isOlive
          ? { borderRadius: size / 2, backgroundColor: theme.oliveFruit }
          : {
              borderTopRightRadius: height,
              borderBottomLeftRadius: height,
              backgroundColor: leafColor,
            },
        move,
      ]}
    />
  );
}

/** Loose olive leaves and small olives around the center of the parent. */
export function OliveBurst(props: OliveBurstProps) {
  return props.burst.pieces.map((_piece, index) => (
    <OlivePieceView key={index} index={index} {...props} />
  ));
}

const styles = StyleSheet.create({
  piece: { position: "absolute", left: "50%", top: "50%" },
});
