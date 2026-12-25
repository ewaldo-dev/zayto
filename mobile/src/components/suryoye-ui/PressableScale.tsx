import React, { useState } from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { useSuryoyeTheme } from "../../theme/colors";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  /** Scale applied while pressed when Reduce Motion is disabled. */
  activeScale?: number;
  /** Shows a subtle warm press tint overlay when pressed. */
  showPressTint?: boolean;
}

/**
 * Shared pressable control using a subtle scale(0.985) and tint instead of
 * jarring opacity flashes. Respects the system Reduce Motion setting.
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
  const reduceMotion = useReducedMotionPreference();
  const [isPressed, setIsPressed] = useState(false);

  const animatedStyle = useAnimatedStyle(() => {
    const target = isPressed && !disabled && !reduceMotion ? activeScale : 1;
    return {
      transform: [
        {
          scale: reduceMotion ? 1 : withTiming(target, { duration: isPressed ? 110 : 140 }),
        },
      ],
    };
  }, [activeScale, disabled, isPressed, reduceMotion]);

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(e) => {
        setIsPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setIsPressed(false);
        onPressOut?.(e);
      }}
      style={[
        style,
        animatedStyle,
        isPressed && !disabled && showPressTint ? { backgroundColor: theme.pressTint } : null,
      ]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
};
