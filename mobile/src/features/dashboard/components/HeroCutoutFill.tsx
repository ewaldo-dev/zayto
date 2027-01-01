import { useId, useState } from "react";
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import Svg, { Defs, Mask, Rect, Text as SvgText } from "react-native-svg";
import { SURAYT_FONTS } from "../../../theme/typography";

/** The width of the glass rim: the white starts right where the rim ends. */
const INSET = 1.5;

interface HeroCutoutFillProps {
  label: string;
  color: string;
  fontSize: number;
  radius: number;
}

/**
 * A white button face with the label cut out of it, so the lava shows through the letters. Decoration
 * only: a transparent React Native text next to it carries the size and the accessible label.
 */
export function HeroCutoutFill({ label, color, fontSize, radius }: HeroCutoutFillProps) {
  const maskId = `cutout${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { fontScale } = useWindowDimensions();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  // SVG text ignores the system text size, so scale it the way the sizing text does.
  const scaledSize = fontSize * fontScale;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { layout } = event.nativeEvent;
    setSize({ width: layout.width, height: layout.height });
  };

  return (
    <View
      testID="cutout"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={handleLayout}
      style={styles.layer}
    >
      {width > 0 && height > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            {/* In a mask, white keeps and black cuts away. */}
            <Mask id={maskId} x="0" y="0" width={width} height={height} maskUnits="userSpaceOnUse">
              <Rect x={0} y={0} width={width} height={height} fill="white" />
              <SvgText
                x={width / 2}
                // Puts the middle of the capitals on the middle of the button.
                y={height / 2 + scaledSize * 0.36}
                textAnchor="middle"
                fontFamily={SURAYT_FONTS.latinBold}
                fontSize={scaledSize}
                fill="black"
              >
                {label}
              </SvgText>
            </Mask>
          </Defs>
          <Rect
            x={INSET}
            y={INSET}
            width={width - INSET * 2}
            height={height - INSET * 2}
            rx={radius - INSET}
            fill={color}
            mask={`url(#${maskId})`}
          />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
