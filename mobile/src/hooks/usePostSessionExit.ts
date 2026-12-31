import { useCallback, useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { navigateBackOrReplace } from "../engine/backNavigation";

/**
 * Exit of a full-screen offer after a session. Leaving, also with the Android back button,
 * always continues to where the learner was heading: the next lesson when one was
 * requested, otherwise back. `isBlocked` keeps the screen open while a system dialog runs.
 */
export function usePostSessionExit(isBlocked: boolean) {
  const router = useRouter();
  const { nextScriptLessonId, nextLessonId } = useLocalSearchParams<{
    nextScriptLessonId?: string;
    nextLessonId?: string;
  }>();
  const leavingRef = useRef(false);

  const leave = useCallback(() => {
    if (isBlocked || leavingRef.current) return;
    leavingRef.current = true;
    if (nextLessonId) {
      router.replace({ pathname: "/lesson/[id]", params: { id: nextLessonId } });
      return;
    }
    if (nextScriptLessonId) {
      router.replace({ pathname: "/alphabet/lesson/[id]", params: { id: nextScriptLessonId } });
      return;
    }
    navigateBackOrReplace(router, "/(tabs)");
  }, [isBlocked, nextLessonId, nextScriptLessonId, router]);

  useEffect(() => {
    // Right after onboarding there is no previous screen, so back would close the app.
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [leave]);

  return { leave, hasNextLesson: Boolean(nextScriptLessonId || nextLessonId) };
}
