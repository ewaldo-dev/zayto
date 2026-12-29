import React, { useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, PanResponder, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Path, Polygon } from "react-native-svg";
import { useSuryoyeTheme } from "../../../theme/colors";
import {
  createCanvasTransform,
  screenToTarget,
  strokePathLength,
  targetToScreen,
} from "../engine/strokeGeometry";
import { StrokePoint, TargetDiacritic, WritingStage, WritingTarget } from "../model/writingTypes";

interface WritingCanvasProps {
  target: WritingTarget;
  stage: WritingStage;
  userStrokes: readonly (readonly StrokePoint[])[];
  activeStroke: readonly StrokePoint[];
  isActiveOnGlyph: boolean;
  showComparisonOverlay: boolean;
  missedDiacritics?: readonly TargetDiacritic[];
  disabled?: boolean;
  onStrokeStart: (pt: StrokePoint) => void;
  onStrokeMove: (pt: StrokePoint) => void;
  onStrokeEnd: () => void;
  onDrawingStateChange?: (isDrawing: boolean) => void;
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
  missedDiacritics,
  disabled = false,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
  onDrawingStateChange,
}) => {
  const theme = useSuryoyeTheme();
  const [size, setSize] = useState({ width: 320, height: 240 });

  const callbacksRef = useRef({
    onStrokeStart,
    onStrokeMove,
    onStrokeEnd,
    onDrawingStateChange,
    disabled,
  });

  const transform = useMemo(
    () => createCanvasTransform(size.width, size.height, target.viewBox),
    [size.height, size.width, target.viewBox]
  );

  const transformRef = useRef(transform);

  useEffect(() => {
    callbacksRef.current = {
      onStrokeStart,
      onStrokeMove,
      onStrokeEnd,
      onDrawingStateChange,
      disabled,
    };
  }, [onStrokeStart, onStrokeMove, onStrokeEnd, onDrawingStateChange, disabled]);

  useEffect(() => {
    transformRef.current = transform;
  }, [transform]);

  useEffect(() => {
    return () => {
      callbacksRef.current.onDrawingStateChange?.(false);
    };
  }, []);

  const toScreen = (pt: StrokePoint): StrokePoint => targetToScreen(pt, transform);

  const [panHandlers, setPanHandlers] = useState<
    Partial<ReturnType<typeof PanResponder.create>["panHandlers"]>
  >({});

  useEffect(() => {
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => !callbacksRef.current.disabled,
      onMoveShouldSetPanResponder: () => !callbacksRef.current.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        if (callbacksRef.current.disabled) return;
        callbacksRef.current.onDrawingStateChange?.(true);
        const { locationX, locationY } = evt.nativeEvent;
        callbacksRef.current.onStrokeStart(
          screenToTarget({ x: locationX, y: locationY }, transformRef.current)
        );
      },
      onPanResponderMove: (evt) => {
        if (callbacksRef.current.disabled) return;
        if (evt.nativeEvent.touches && evt.nativeEvent.touches.length > 1) return;
        const { locationX, locationY } = evt.nativeEvent;
        callbacksRef.current.onStrokeMove(
          screenToTarget({ x: locationX, y: locationY }, transformRef.current)
        );
      },
      onPanResponderRelease: () => {
        callbacksRef.current.onDrawingStateChange?.(false);
        callbacksRef.current.onStrokeEnd();
      },
      onPanResponderTerminate: () => {
        callbacksRef.current.onDrawingStateChange?.(false);
        callbacksRef.current.onStrokeEnd();
      },
    });
    setPanHandlers(responder.panHandlers);
  }, []);

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 20 && height > 20) {
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    }
  };

  const committedStrokeShapes = useMemo(() => {
    return userStrokes.map((stroke, idx) => {
      if (stroke.length === 0) return null;
      const isDot = stroke.length === 1 || strokePathLength(stroke) < 0.025;
      if (isDot) {
        const pt = targetToScreen(stroke[0], transform);
        return { kind: "dot" as const, key: `u_dot_${idx}`, cx: pt.x, cy: pt.y };
      }
      return {
        kind: "path" as const,
        key: `u_s_${idx}`,
        d: buildSvgPath(stroke.map((pt) => targetToScreen(pt, transform))),
      };
    });
  }, [transform, userStrokes]);

  const baselineScreenY = toScreen({ x: 0, y: target.baselineY }).y;
  const upperGuideY = toScreen({ x: 0, y: -0.44 }).y;
  const lowerGuideY = toScreen({ x: 0, y: 0.28 }).y;

  const ghostOpacity = showComparisonOverlay ? 0.28 : stage === "guided" ? 0.22 : 0;

  const outlineGroupTx = transform.offsetX - transform.viewBox.minX * transform.scale;
  const outlineGroupTy = transform.offsetY - transform.viewBox.minY * transform.scale;

  const activeStrokeColor =
    stage === "guided"
      ? isActiveOnGlyph
        ? theme.successText
        : theme.terracottaText
      : theme.primaryText;

  // Scale pen thickness smoothly so 7-10 letter words stay crisp and never turn into thick blobs
  const penWidth = Math.max(3.6, Math.min(7.5, transform.scale * 0.042));
  const activePenWidth = penWidth + 0.5;
  const dotRadius = Math.max(3.2, Math.min(6, penWidth * 0.8));

  // Subtle RTL direction indicator on the right edge of the baseline
  const rtlArrowRightX = size.width - 22;
  const rtlArrowLeftX = size.width - 42;

  return (
    <View
      style={[
        styles.container,
        target.kind === "word" && styles.wordContainer,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
      onLayout={handleLayout}
      {...panHandlers}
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
              stroke={theme.goldBorder}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <Polygon
              points={`${rtlArrowLeftX},${baselineScreenY - 12} ${rtlArrowLeftX + 7},${baselineScreenY - 16} ${rtlArrowLeftX + 7},${baselineScreenY - 8}`}
              fill={theme.goldBorder}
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
                <Path d={outline.d} fill={theme.textPrimary} fillOpacity={ghostOpacity} />
              </G>
            ))}
          </G>
        )}

        {/* Missed diacritic highlight rings on comparison overlay */}
        {showComparisonOverlay &&
          missedDiacritics &&
          missedDiacritics.length > 0 &&
          missedDiacritics.map((diac) => {
            const pt = toScreen(diac.anchor);
            const ringRadius = Math.max(12, Math.min(20, transform.scale * 0.13));
            return (
              <Circle
                key={`missed_${diac.id}`}
                cx={pt.x}
                cy={pt.y}
                r={ringRadius}
                fill={theme.terracotta}
                fillOpacity={0.14}
                stroke={theme.terracotta}
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            );
          })}

        {/* Committed user strokes */}
        {committedStrokeShapes.map((shape) => {
          if (!shape) return null;
          return shape.kind === "dot" ? (
            <Circle
              key={shape.key}
              cx={shape.cx}
              cy={shape.cy}
              r={dotRadius}
              fill={theme.primary}
            />
          ) : (
            <Path
              key={shape.key}
              d={shape.d}
              stroke={theme.primary}
              strokeWidth={penWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          );
        })}

        {/* Currently active stroke */}
        {activeStroke.length > 0 && (
          <Path
            d={buildSvgPath(activeStroke.map(toScreen))}
            stroke={activeStrokeColor}
            strokeWidth={activePenWidth}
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
    height: 280,
    borderRadius: 20,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  wordContainer: {
    height: 260,
  },
});
