import React, { useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, PanResponder, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Path, Polygon } from "react-native-svg";
import { useSuryoyeTheme } from "../../../theme/colors";
import { createCanvasTransform, screenToTarget, targetToScreen } from "../engine/strokeGeometry";
import { StrokePoint, WritingStage, WritingTarget } from "../model/writingTypes";

interface WritingCanvasProps {
  target: WritingTarget;
  stage: WritingStage;
  userStrokes: readonly (readonly StrokePoint[])[];
  activeStroke: readonly StrokePoint[];
  isActiveOnGlyph: boolean;
  showComparisonOverlay: boolean;
  hintFlashId: number;
  disabled?: boolean;
  onStrokeStart: (pt: StrokePoint) => void;
  onStrokeMove: (pt: StrokePoint) => void;
  onStrokeEnd: () => void;
}

function buildSvgPath(points: readonly StrokePoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.5).toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
}

/**
 * Reusable interactive SVG writing canvas for Serto letters and words.
 * Renders the exact NotoSansSyriacWestern-Regular SVG outline as ghost guide
 * and maps touch coordinates into viewBox space for screen-size-independent scoring.
 */
export const WritingCanvas: React.FC<WritingCanvasProps> = ({
  target,
  stage,
  userStrokes,
  activeStroke,
  isActiveOnGlyph,
  showComparisonOverlay,
  hintFlashId,
  disabled = false,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
}) => {
  const theme = useSuryoyeTheme();
  const [size, setSize] = useState({ width: 320, height: 240 });
  const [showHintFlash, setShowHintFlash] = useState(false);

  const callbacksRef = useRef({ onStrokeStart, onStrokeMove, onStrokeEnd, disabled });
  callbacksRef.current = { onStrokeStart, onStrokeMove, onStrokeEnd, disabled };

  const transform = useMemo(
    () => createCanvasTransform(size.width, size.height, target.viewBox),
    [size.height, size.width, target.viewBox]
  );

  const transformRef = useRef(transform);
  transformRef.current = transform;

  const toScreen = (pt: StrokePoint): StrokePoint => targetToScreen(pt, transform);

  // Brief visual highlight of the exact Serto outline when the user taps "Voorbeeld"
  useEffect(() => {
    if (hintFlashId === 0) return;
    setShowHintFlash(true);
    const timer = setTimeout(() => setShowHintFlash(false), 1400);
    return () => clearTimeout(timer);
  }, [hintFlashId]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !callbacksRef.current.disabled,
        onMoveShouldSetPanResponder: () => !callbacksRef.current.disabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          if (callbacksRef.current.disabled) return;
          const { locationX, locationY } = evt.nativeEvent;
          callbacksRef.current.onStrokeStart(
            screenToTarget({ x: locationX, y: locationY }, transformRef.current)
          );
        },
        onPanResponderMove: (evt) => {
          if (callbacksRef.current.disabled) return;
          const { locationX, locationY } = evt.nativeEvent;
          callbacksRef.current.onStrokeMove(
            screenToTarget({ x: locationX, y: locationY }, transformRef.current)
          );
        },
        onPanResponderRelease: () => {
          callbacksRef.current.onStrokeEnd();
        },
        onPanResponderTerminate: () => {
          callbacksRef.current.onStrokeEnd();
        },
      }),
    []
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 20 && height > 20) {
      setSize({ width, height });
    }
  };

  const baselineScreenY = toScreen({ x: 0, y: target.baselineY }).y;
  const upperGuideY = toScreen({ x: 0, y: -0.44 }).y;
  const lowerGuideY = toScreen({ x: 0, y: 0.28 }).y;

  const hasUserInk = userStrokes.length > 0 || activeStroke.length > 0;
  const ghostOpacity = showHintFlash
    ? 0.42
    : showComparisonOverlay
      ? 0.28
      : stage === "guided"
        ? 0.22
        : stage === "faded"
          ? hasUserInk
            ? 0.06
            : 0.2
          : 0;

  const ghostColor = showHintFlash ? theme.saffron : theme.textPrimary;
  const outlineGroupTx = transform.offsetX - transform.viewBox.minX * transform.scale;
  const outlineGroupTy = transform.offsetY - transform.viewBox.minY * transform.scale;

  const activeStrokeColor =
    stage === "guided" ? (isActiveOnGlyph ? theme.success : theme.terracotta) : theme.primary;

  // Subtle RTL direction indicator on the right edge of the baseline
  const rtlArrowRightX = size.width - 22;
  const rtlArrowLeftX = size.width - 42;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
      onLayout={handleLayout}
      {...panResponder.panHandlers}
      accessibilityLabel="Schrijfveld voor Serto"
    >
      <Svg width={size.width} height={size.height} pointerEvents="none">
        {/* Writing guide lines: ascender, baseline, descender */}
        <Line
          x1={16}
          y1={upperGuideY}
          x2={size.width - 16}
          y2={upperGuideY}
          stroke={theme.border}
          strokeWidth={1}
          strokeDasharray="4 6"
        />
        <Line
          x1={16}
          y1={baselineScreenY}
          x2={size.width - 16}
          y2={baselineScreenY}
          stroke={theme.archStroke}
          strokeWidth={1.5}
        />
        <Line
          x1={16}
          y1={lowerGuideY}
          x2={size.width - 16}
          y2={lowerGuideY}
          stroke={theme.border}
          strokeWidth={1}
          strokeDasharray="4 6"
        />

        {/* Subtle RTL indicator arrow on the right side of the baseline */}
        {stage !== "freehand" && !showComparisonOverlay && (
          <>
            <Line
              x1={rtlArrowRightX}
              y1={baselineScreenY - 12}
              x2={rtlArrowLeftX + 5}
              y2={baselineScreenY - 12}
              stroke={theme.gold}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <Polygon
              points={`${rtlArrowLeftX},${baselineScreenY - 12} ${rtlArrowLeftX + 7},${baselineScreenY - 16} ${rtlArrowLeftX + 7},${baselineScreenY - 8}`}
              fill={theme.gold}
            />
          </>
        )}

        {/* Exact NotoSansSyriacWestern SVG ghost overlay */}
        {ghostOpacity > 0 && target.outlinePaths.length > 0 && (
          <G
            transform={`translate(${outlineGroupTx.toFixed(2)}, ${outlineGroupTy.toFixed(2)}) scale(${transform.scale.toFixed(4)})`}
          >
            {target.outlinePaths.map((outline) => (
              <G
                key={outline.id}
                transform={`translate(${outline.offsetX.toFixed(4)}, ${outline.offsetY.toFixed(4)})`}
              >
                <Path d={outline.d} fill={ghostColor} fillOpacity={ghostOpacity} />
              </G>
            ))}
          </G>
        )}

        {/* Committed user strokes */}
        {userStrokes.map((stroke, idx) =>
          stroke.length <= 2 ? (
            <Circle
              key={`u_dot_${idx}`}
              cx={toScreen(stroke[0]).x}
              cy={toScreen(stroke[0]).y}
              r={6}
              fill={theme.primary}
            />
          ) : (
            <Path
              key={`u_s_${idx}`}
              d={buildSvgPath(stroke.map(toScreen))}
              stroke={theme.primary}
              strokeWidth={7.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          )
        )}

        {/* Currently active stroke */}
        {activeStroke.length > 0 && (
          <Path
            d={buildSvgPath(activeStroke.map(toScreen))}
            stroke={activeStrokeColor}
            strokeWidth={8}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: 270,
    borderRadius: 20,
    borderWidth: 1.5,
    overflow: "hidden",
  },
});
