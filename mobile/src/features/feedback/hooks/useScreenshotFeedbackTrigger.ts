import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as ScreenCapture from "expo-screen-capture";

const SCREENSHOT_COOLDOWN_MS = 2500;

/**
 * Listens for native OS screenshots and invokes onDetected when enabled.
 * Automatically paused on web or during proctored exams.
 * Android 14+ uses DETECT_SCREEN_CAPTURE (no media permission required);
 * Android 13 is intentionally silent because READ_MEDIA_IMAGES is blocked in app.json.
 */
export function useScreenshotFeedbackTrigger(enabled: boolean, onDetected: () => void): void {
  const onDetectedRef = useRef(onDetected);
  const lastTriggeredAtRef = useRef(0);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!enabled || Platform.OS === "web") return;

    let subscription: { remove: () => void } | null = null;
    try {
      subscription = ScreenCapture.addScreenshotListener(() => {
        const now = Date.now();
        if (now - lastTriggeredAtRef.current < SCREENSHOT_COOLDOWN_MS) {
          return;
        }
        lastTriggeredAtRef.current = now;
        onDetectedRef.current();
      });
    } catch (err) {
      console.warn("Unable to attach screenshot listener:", err);
    }

    return () => {
      try {
        subscription?.remove();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [enabled]);
}
