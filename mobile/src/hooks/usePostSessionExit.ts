import { useCallback, useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { navigateBackOrReplace } from "../engine/backNavigation";

/** Where the learner was heading when an offer came in between. */
export type PostSessionDestination = {
  nextScriptLessonId?: string;
  /** Number of the letter round of that script lesson. */
  nextScriptRound?: string;
  nextLessonId?: string;
  exitTo?: "learn";
};

/**
 * Exit of a full-screen offer after a session. Leaving, also with the Android back button,
 * always continues to where the learner was heading: the next lesson when one was
 * requested, otherwise back. `isBlocked` keeps the screen open while a system dialog runs.
 * Every way out shares one lock, so only the first tap or back press counts.
 */
export function usePostSessionExit(isBlocked: boolean) {
  const router = useRouter();
  const { nextScriptLessonId, nextScriptRound, nextLessonId, exitTo } =
    useLocalSearchParams<PostSessionDestination>();
  const leavingRef = useRef(false);

  const goOn = useCallback(() => {
    if (nextLessonId) {
      router.replace({ pathname: "/lesson/[id]", params: { id: nextLessonId } });
      return;
    }
    if (nextScriptLessonId) {
      router.replace({
        pathname: "/alphabet/lesson/[id]",
        params: {
          id: nextScriptLessonId,
          ...(nextScriptRound && { round: nextScriptRound }),
        },
      });
      return;
    }
    navigateBackOrReplace(router, exitTo === "learn" ? "/(tabs)/learn" : "/(tabs)");
  }, [exitTo, nextLessonId, nextScriptLessonId, nextScriptRound, router]);

  /** Leaves once `prepare` succeeds; when it returns false the screen stays usable. */
  const leaveAfter = useCallback(
    (prepare: () => boolean) => {
      if (isBlocked || leavingRef.current) return;
      leavingRef.current = true;
      if (prepare()) goOn();
      else leavingRef.current = false;
    },
    [goOn, isBlocked]
  );

  const leave = useCallback(() => leaveAfter(() => true), [leaveAfter]);

  useEffect(() => {
    // Right after onboarding there is no previous screen, so back would close the app.
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [leave]);

  return { leave, leaveAfter, hasNextLesson: Boolean(nextScriptLessonId || nextLessonId) };
}
