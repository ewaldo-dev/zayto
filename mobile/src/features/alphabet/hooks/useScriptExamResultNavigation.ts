import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, type Href } from "expo-router";
import {
  readLearningProgress,
  readScriptPhaseSummary,
} from "../../../engine/learningProgressReader";

export type ScriptExamResultTarget = "part_one" | "part_two" | "learn_path";

const LEARN_PATH: Href = "/(tabs)/learn";

/** Reads the progress as it is now, so lessons that this exam ticked off are passed over. */
function resolveHref(target: ScriptExamResultTarget): Href {
  try {
    if (target === "part_two") {
      const next = readLearningProgress().primaryAction;
      if (next?.kind === "lesson") {
        return { pathname: "/lesson/[id]", params: { id: next.lesson.id } };
      }
    }
    if (target === "part_one") {
      const lesson = readScriptPhaseSummary().activeLesson;
      if (lesson) return { pathname: "/alphabet/lesson/[id]", params: { id: lesson.id } };
    }
  } catch (err) {
    console.warn("Failed to read the next step after Fasetoets 1:", err);
  }
  return LEARN_PATH;
}

/**
 * Leaves the result of Fasetoets 1. The first tap wins and waits until the result is saved. An
 * effect does the navigation, so a tap that still waits is dropped when the screen unmounts.
 */
export function useScriptExamResultNavigation(
  isSaved: boolean
): (target: ScriptExamResultTarget) => void {
  const router = useRouter();
  const [target, setTarget] = useState<ScriptExamResultTarget | null>(null);
  const hasLeftRef = useRef(false);

  useEffect(() => {
    if (!target || !isSaved || hasLeftRef.current) return;
    hasLeftRef.current = true;
    router.replace(resolveHref(target));
  }, [target, isSaved, router]);

  return useCallback((next) => setTarget((current) => current ?? next), []);
}
