import React, { useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, PanResponder, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Path, Polygon } from "react-native-svg";
import { useSuryoyeTheme } from "../../../theme/colors";
import {
  createCanvasTransform,
  resampleStroke,
  screenToTarget,
  targetToScreen,
} from "../engine/strokeGeometry";
import {
  GuidedStrokeProgress,
  StrokePoint,
  WritingStage,
  WritingTarget,
} from "../model/writingTypes";

interface WritingCanvasProps {
  target: WritingTarget;
  stage: WritingStage;
  userStrokes: readonly (readonly StrokePoint[])[];
  activeStroke: readonly StrokePoint[];
  guidedProgress: GuidedStrokeProgress | null;
  showComparisonOverlay: boolean;
  demoRunId: number;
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
 * Maps touch coordinates into the target's normalized viewBox space so evaluation
 * is completely independent of screen size (phone vs tablet).
 */
export const WritingCanvas: React.FC<WritingCanvasProps> = ({
  target,
  stage,
  userStrokes,
  activeStroke,
  guidedProgress,
  showComparisonOverlay,
  demoRunId,
  disabled = false,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
}) => {
  const theme = useSuryoyeTheme();
  const [size, setSize] = useState({ width: 320, height: 240 });
  const [demoFraction, setDemoFraction] = useState<number | null>(null);

  const callbacksRef = useRef({ onStrokeStart, onStrokeMove, onStrokeEnd, disabled });
  callbacksRef.current = { onStrokeStart, onStrokeMove, onStrokeEnd, disabled };

  const transform = useMemo(
    () => createCanvasTransform(size.width, size.height, target.viewBox),
    [size.height, size.width, target.viewBox]
  );

  const transformRef = useRef(transform);
  transformRef.current = transform;

  const toScreen = (pt: StrokePoint): StrokePoint => targetToScreen(pt, transform);

  // Animated RTL demo stroke when demoRunId increments
  useEffect(() => {
    if (demoRunId === 0) return;
    let frameId = 0;
    const startTs = Date.now();
    const durationMs = 1150;

    const tick = () => {
      const elapsed = Date.now() - startTs;
      const frac = Math.min(1, elapsed / durationMs);
      setDemoFraction(frac);
      if (frac < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => setDemoFraction(null), 350);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [demoRunId]);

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
  const ghostOpacity = showComparisonOverlay
    ? 0.28
    : stage === "guided"
      ? 0.22
      : stage === "faded"
        ? hasUserInk
          ? 0.06
          : 0.2
        : 0;
  const hasFontOutlines = target.outlinePaths.length > 0;
  const outlineGroupTx = transform.offsetX - transform.viewBox.minX * transform.scale;
  const outlineGroupTy = transform.offsetY - transform.viewBox.minY * transform.scale;

  const firstSkeleton = target.skeletonStrokes[0];
  const rtlStart = firstSkeleton?.[0] ? toScreen(firstSkeleton[0]) : null;
  const demoStrokes = useMemo(() => {
    if (demoFraction === null || target.skeletonStrokes.length === 0) return null;
    const sampledAll = target.skeletonStrokes
      .filter((s) => s.length >= 2)
      .map((s) => resampleStroke(s, 40));
    const totalPts = sampledAll.reduce((acc, s) => acc + s.length, 0);
    if (totalPts < 2) return null;

    let remaining = Math.max(2, Math.round(demoFraction * totalPts));
    const visible: StrokePoint[][] = [];
    for (const s of sampledAll) {
      if (remaining <= 0) break;
      if (remaining >= s.length) {
        visible.push(s.map((pt) => targetToScreen(pt, transform)));
        remaining -= s.length;
      } else {
        visible.push(s.slice(0, Math.max(2, remaining)).map((pt) => targetToScreen(pt, transform)));
        remaining = 0;
      }
    }
    return visible;
  }, [demoFraction, target.skeletonStrokes, transform]);

  const activeStrokeColor =
    stage === "guided" && guidedProgress
      ? guidedProgress.wrongDirection
        ? theme.error
        : guidedProgress.isOnTrack
          ? theme.success
          : theme.terracotta
      : theme.primary;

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

        {/* Ghost reference: exact NotoSansSyriacWestern SVG outlines when available */}
        {ghostOpacity > 0 && hasFontOutlines && (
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

        {/* Fallback ghost strokes when no TTF outline is present */}
        {ghostOpacity > 0 &&
          !hasFontOutlines &&
          target.skeletonStrokes.map((stroke, idx) => (
            <Path
              key={`ghost_s_${idx}`}
              d={buildSvgPath(stroke.map(toScreen))}
              stroke={theme.textPrimary}
              strokeOpacity={ghostOpacity}
              strokeWidth={12}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}

        {ghostOpacity > 0 &&
          !hasFontOutlines &&
          target.diacritics.map((diac) =>
            diac.kind === "dot" ? (
              <Circle
                key={diac.id}
                cx={toScreen(diac.anchor).x}
                cy={toScreen(diac.anchor).y}
                r={7}
                fill={theme.textPrimary}
                fillOpacity={ghostOpacity}
              />
            ) : (
              diac.strokes.map((s, sIdx) => (
                <Path
                  key={`${diac.id}_${sIdx}`}
                  d={buildSvgPath(s.map(toScreen))}
                  stroke={theme.textPrimary}
                  strokeOpacity={ghostOpacity}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))
            )
          )}

        {/* RTL start marker (shown in guided/faded before drawing) */}
        {rtlStart && stage !== "freehand" && !showComparisonOverlay && (
          <>
            <Circle
              cx={rtlStart.x}
              cy={rtlStart.y}
              r={8}
              fill={theme.gold}
              fillOpacity={0.9}
              stroke={theme.surfaceElevated}
              strokeWidth={2}
            />
            <Polygon
              points={`${rtlStart.x - 16},${rtlStart.y} ${rtlStart.x - 10},${rtlStart.y - 4} ${rtlStart.x - 10},${rtlStart.y + 4}`}
              fill={theme.gold}
            />
          </>
        )}

        {/* Animated RTL demo stroke(s) */}
        {demoStrokes && demoStrokes.length > 0 && (
          <>
            {demoStrokes.map((pts, idx) => (
              <Path
                key={`demo_${idx}`}
                d={buildSvgPath(pts)}
                stroke={theme.saffron}
                strokeWidth={7}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
            <Circle
              cx={
                demoStrokes[demoStrokes.length - 1][demoStrokes[demoStrokes.length - 1].length - 1]
                  .x
              }
              cy={
                demoStrokes[demoStrokes.length - 1][demoStrokes[demoStrokes.length - 1].length - 1]
                  .y
              }
              r={7}
              fill={theme.primary}
            />
          </>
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
