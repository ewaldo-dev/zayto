import React, { useMemo } from "react";
import { Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "../../theme/colors";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends Omit<PressableProps, "style" | "children"> {
  style?: StyleProp<ViewStyle>;
  /** Scale applied while pressed when Reduce Motion is disabled. */
  activeScale?: number;
  /** Shows a subtle warm press tint overlay above the background and below children. */
  showPressTint?: boolean;
  children?: React.ReactNode;
}

/**
 * Shared pressable control using UI-thread scale(0.985) and an absolute tint overlay
 * rendered above the caller's background and below children (preserving shadows on iOS
 * by never setting `overflow: "hidden"` on the shadow-carrying container).
 */
export const PressableScale: React.FC<PressableScaleProps> = ({
  style,
  activeScale = 0.985,
  showPressTint = true,
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...rest
}) => {
  const theme = useSuryoyeTheme();
  const reduceMotion = Boolean(useReducedMotion());
  const pressedSv = useSharedValue(0);

  const cornerRadii = useMemo<ViewStyle>(() => {
    const flat = StyleSheet.flatten(style);
    if (!flat) return {};
    return {
      borderRadius: flat.borderRadius,
      borderTopLeftRadius: flat.borderTopLeftRadius,
      borderTopRightRadius: flat.borderTopRightRadius,
      borderBottomLeftRadius: flat.borderBottomLeftRadius,
      borderBottomRightRadius: flat.borderBottomRightRadius,
    };
  }, [style]);

  const animatedStyle = useAnimatedStyle(() => {
    const pressed = disabled ? 0 : pressedSv.value;
    return {
      transform: [
        {
          scale: reduceMotion ? 1 : 1 + (activeScale - 1) * pressed,
        },
      ],
    };
  }, [activeScale, disabled, pressedSv, reduceMotion]);

  const tintOverlayStyle = useAnimatedStyle(
    () => ({
      opacity: showPressTint && !disabled ? pressedSv.value : 0,
    }),
    [disabled, pressedSv, showPressTint]
  );

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(e) => {
        if (!disabled) {
          // eslint-disable-next-line react-hooks/immutability -- Reanimated SharedValue is intentionally mutated on press
          pressedSv.value = withTiming(1, { duration: reduceMotion ? 0 : 110 });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        // eslint-disable-next-line react-hooks/immutability -- Reanimated SharedValue is intentionally mutated on release
        pressedSv.value = withTiming(0, { duration: reduceMotion ? 0 : 140 });
        onPressOut?.(e);
      }}
      style={[style, animatedStyle]}
      {...rest}
    >
      {showPressTint && (
        <Animated.View
          testID="pressable-tint-overlay"
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            cornerRadii,
            { backgroundColor: theme.pressTint },
            tintOverlayStyle,
          ]}
        />
      )}
      {children}
    </AnimatedPressable>
  );
};
