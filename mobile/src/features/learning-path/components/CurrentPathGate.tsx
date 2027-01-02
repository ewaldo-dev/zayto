import { type PropsWithChildren, useEffect, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { isPreviousPathExamKey, isPreviousPathLessonId } from "../../../engine/previousPathLinks";

/**
 * Sends a link to a lesson or exam of the old path to the learning path. It decides before the
 * screen mounts, because an exam screen stores a session as soon as it does.
 */
export function CurrentPathGate({ children }: PropsWithChildren) {
  const router = useRouter();
  const { id, key } = useLocalSearchParams<{ id?: string; key?: string }>();
  const isOld = useMemo(
    () =>
      (typeof id === "string" && isPreviousPathLessonId(id)) ||
      (typeof key === "string" && isPreviousPathExamKey(key)),
    [id, key]
  );

  useEffect(() => {
    if (isOld) router.replace("/(tabs)/learn");
  }, [isOld, router]);

  return isOld ? null : children;
}
