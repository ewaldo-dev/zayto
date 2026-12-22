import { useEffect, useRef } from "react";
import { AppState, Dimensions, Platform } from "react-native";
import { Accelerometer } from "expo-sensors";

/**
 * Net acceleration above gravity (1G) required to count a sample as a shake peak.
 * Thresholds are net values: a resting device always reports magnitude ~1.0, so
 * comparing raw magnitude would make laying the phone down look like a shake.
 */
export const SHAKE_NET_G_THRESHOLD = 1.2;
export const SHAKE_NET_G_THRESHOLD_TABLET = 0.8;
export const TABLET_SHORTEST_SIDE_DP = 600;
export const SHAKE_SAMPLE_INTERVAL_MS = 50;
export const SHAKE_WINDOW_MS = 900;
export const SHAKE_MIN_PEAK_GAP_MS = 180;
export const SHAKE_REQUIRED_PEAKS = 2;
export const SHAKE_COOLDOWN_MS = 4000;

export interface ShakeDetectorState {
  peakTimestamps: number[];
  lastTriggeredAt: number;
}

/**
 * Resolves the net shake threshold from physical screen dimensions so
 * heavier tablets trigger reliably even when running in split-screen mode.
 */
export function getShakeThresholdForScreen(width: number, height: number): number {
  return Math.min(width, height) >= TABLET_SHORTEST_SIDE_DP
    ? SHAKE_NET_G_THRESHOLD_TABLET
    : SHAKE_NET_G_THRESHOLD;
}

/**
 * Evaluates a single 3-axis accelerometer sample (in G units) and returns
 * whether a deliberate shake gesture was completed.
 */
export function evaluateShakeSample(
  sample: { x: number; y: number; z: number },
  nowMs: number,
  state: ShakeDetectorState,
  thresholdG: number = SHAKE_NET_G_THRESHOLD
): boolean {
  if (state.lastTriggeredAt > 0 && nowMs - state.lastTriggeredAt < SHAKE_COOLDOWN_MS) {
    return false;
  }

  const magnitude = Math.sqrt(sample.x * sample.x + sample.y * sample.y + sample.z * sample.z);
  const netAcceleration = Math.abs(magnitude - 1.0);
  if (netAcceleration < thresholdG) {
    return false;
  }

  let writeIdx = 0;
  for (let i = 0; i < state.peakTimestamps.length; i += 1) {
    const ts = state.peakTimestamps[i];
    if (nowMs - ts <= SHAKE_WINDOW_MS) {
      state.peakTimestamps[writeIdx] = ts;
      writeIdx += 1;
    }
  }
  state.peakTimestamps.length = writeIdx;

  const lastPeakTs = writeIdx > 0 ? state.peakTimestamps[writeIdx - 1] : undefined;
  if (lastPeakTs !== undefined && nowMs - lastPeakTs < SHAKE_MIN_PEAK_GAP_MS) {
    return false;
  }

  state.peakTimestamps.push(nowMs);

  if (state.peakTimestamps.length >= SHAKE_REQUIRED_PEAKS) {
    state.peakTimestamps.length = 0;
    state.lastTriggeredAt = nowMs;
    return true;
  }

  return false;
}

/**
 * Listens for deliberate device shakes via the accelerometer when enabled
 * and the app is active in the foreground.
 */
export function useShakeFeedbackTrigger(enabled: boolean, onShake: () => void): void {
  const onShakeRef = useRef(onShake);
  const detectorStateRef = useRef<ShakeDetectorState>({
    peakTimestamps: [],
    lastTriggeredAt: 0,
  });

  useEffect(() => {
    onShakeRef.current = onShake;
  }, [onShake]);

  useEffect(() => {
    if (!enabled || Platform.OS === "web") return;

    let active = AppState.currentState === "active";
    let sensorSub: { remove: () => void } | null = null;

    const startSensor = () => {
      if (sensorSub) return;
      try {
        const { width, height } = Dimensions.get("screen");
        const thresholdG = getShakeThresholdForScreen(width, height);
        Accelerometer.setUpdateInterval(SHAKE_SAMPLE_INTERVAL_MS);
        sensorSub = Accelerometer.addListener((data) => {
          if (!active) return;
          if (evaluateShakeSample(data, Date.now(), detectorStateRef.current, thresholdG)) {
            onShakeRef.current();
          }
        });
      } catch (err) {
        console.warn("Unable to start accelerometer shake listener:", err);
      }
    };

    const stopSensor = () => {
      try {
        sensorSub?.remove();
      } catch {
        // Ignore sensor cleanup errors
      }
      sensorSub = null;
    };

    if (active) {
      startSensor();
    }

    const appSub = AppState.addEventListener("change", (nextState) => {
      active = nextState === "active";
      if (active) {
        startSensor();
      } else {
        stopSensor();
      }
    });

    return () => {
      appSub.remove();
      stopSensor();
    };
  }, [enabled]);
}
