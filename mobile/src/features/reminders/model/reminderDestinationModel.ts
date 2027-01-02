import type { Href } from "expo-router";
import { buildScriptLessonHref } from "../../../engine/courseStepRoute";
import type { LearningNextAction } from "../../../engine/learningProgressModel";

const FULL_SCREEN_ROUTES = new Set([
  "onboarding",
  "welcome-back",
  "path-renewed",
  "lesson",
  "review-session",
  "exam",
  "chapter-story",
  "save-progress",
  "reminder-offer",
  "exam-level-offer",
]);
const ALPHABET_SESSIONS = new Set(["lesson", "exam", "practice", "write"]);

/** True on a screen where leaving would interrupt a session, story, or pending choice. */
export function isBusyRoute(segments: readonly string[]): boolean {
  const [root, child] = segments;
  if (FULL_SCREEN_ROUTES.has(root)) return true;
  if (root === "alphabet") return ALPHABET_SESSIONS.has(child);
  if (root === "dictionary") return child === "write";
  if (root === "paradigms") return child === "practice";
  return root === "reading" && child !== undefined;
}

/** Due reviews first, then the next lesson. An exam is never opened directly. */
export function resolveReminderDestination(
  dueCount: number,
  isSilent: boolean,
  action: LearningNextAction | null
): Href {
  if (dueCount > 0) {
    return { pathname: "/review-session", params: { mode: "due", silent: isSilent ? "1" : "0" } };
  }
  if (action?.kind === "script_lesson") {
    return buildScriptLessonHref(action.lesson.id, action.round);
  }
  if (action?.kind === "lesson") {
    return { pathname: "/lesson/[id]", params: { id: action.lesson.id } };
  }
  return "/(tabs)/learn";
}
