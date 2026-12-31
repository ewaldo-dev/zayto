import { useCallback, useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { navigateBackOrReplace } from "../engine/backNavigation";

/** Where the learner was heading when an offer came in between. */
export type PostSessionDestination = {
  nextScriptLessonId?: string;
  nextLessonId?: string;
  exitTo?: "learn";
};

/**
 * Exit of a full-screen offer after a session. Leaving, also with the Android back button,
 * always continues to where the learner was heading: the next lesson when one was
 * requested, otherwise back. `isBlocked` keeps the screen open while a system dialog runs.
 * `resolveNextOffer` may put one more offer before that destination. Every way out shares one
 * lock, so only the first tap or back press counts.
 */
export function usePostSessionExit(
  isBlocked: boolean,
  resolveNextOffer?: (destination: PostSessionDestination) => Href | null
) {
  const router = useRouter();
  const { nextScriptLessonId, nextLessonId, exitTo } =
    useLocalSearchParams<PostSessionDestination>();
  const leavingRef = useRef(false);

  const goOn = useCallback(() => {
    const nextOffer = resolveNextOffer?.({
      ...(nextScriptLessonId && { nextScriptLessonId }),
      ...(nextLessonId && { nextLessonId }),
      ...(exitTo && { exitTo }),
    });
    if (nextOffer) {
      router.replace(nextOffer);
      return;
    }
    if (nextLessonId) {
      router.replace({ pathname: "/lesson/[id]", params: { id: nextLessonId } });
      return;
    }
    if (nextScriptLessonId) {
      router.replace({ pathname: "/alphabet/lesson/[id]", params: { id: nextScriptLessonId } });
      return;
    }
    navigateBackOrReplace(router, exitTo === "learn" ? "/(tabs)/learn" : "/(tabs)");
  }, [exitTo, nextLessonId, nextScriptLessonId, resolveNextOffer, router]);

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
