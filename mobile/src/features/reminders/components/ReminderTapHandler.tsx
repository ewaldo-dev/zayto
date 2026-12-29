import { useEffect, useRef } from "react";
import { useRouter, useSegments } from "expo-router";
import { subscribeToReminderTaps } from "../engine/reminderService";
import { readReminderDestination } from "../engine/reminderTapEngine";

interface ReminderTapHandlerProps {
  /** Stays false until the database, fonts, and stored flags are loaded. */
  isReady: boolean;
}

/**
 * Opens a fitting exercise when a reminder is tapped, also when that tap started the app.
 * Renders nothing: `useSegments` updates on every navigation, and in its own component that
 * does not re-render the root layout.
 */
export function ReminderTapHandler({ isReady }: ReminderTapHandlerProps): null {
  const router = useRouter();
  const segments = useSegments();
  const segmentsRef = useRef<readonly string[]>(segments);

  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  useEffect(() => {
    if (!isReady) return;
    return subscribeToReminderTaps(() => {
      try {
        const destination = readReminderDestination(segmentsRef.current);
        if (destination) router.navigate(destination);
      } catch (err) {
        console.warn("Failed to open the tapped reminder:", err);
      }
    });
  }, [isReady, router]);

  return null;
}
