import { useEffect, useRef } from "react";
import { useRouter, useSegments } from "expo-router";
import { subscribeToReminderTaps } from "../engine/reminderService";
import { readReminderDestination } from "../engine/reminderTapEngine";

/**
 * Opens a fitting exercise when a reminder is tapped, also when that tap started the app.
 * `isReady` must stay false until the database, fonts, and stored flags are loaded.
 */
export function useReminderResponse(isReady: boolean): void {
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
}
