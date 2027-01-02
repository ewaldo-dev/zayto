import type { FeedbackCategory } from "../../../core/db/repositories";

export type { FeedbackCategory };

export interface FeedbackCategoryOption {
  id: FeedbackCategory;
  labelNl: string;
}

export const FEEDBACK_CATEGORY_OPTIONS: readonly FeedbackCategoryOption[] = [
  { id: "bug", labelNl: "Fout in app" },
  { id: "language", labelNl: "Taal of vertaling" },
  { id: "idea", labelNl: "Idee" },
] as const;

export type BreadcrumbKind = "navigation" | "action" | "context" | "error";

export interface BreadcrumbEntry {
  ts: number;
  kind: BreadcrumbKind;
  screen: string;
  action: string;
  detail?: string;
}

export interface StudyFeedbackContext {
  lessonId?: string;
  wordId?: string;
  sentenceId?: string;
  letterId?: string;
  stepType?: string;
}

export interface FeedbackRuntimeContext {
  appVersion: string;
  contentVersion: string;
  platform: string;
  platformVersion: string;
  screenWidth: number;
  screenHeight: number;
  studyContext: StudyFeedbackContext;
}

export interface FeedbackSubmitResult {
  id: string;
  delivery: "sent" | "queued_offline" | "queued_unconfigured" | "queued_no_consent" | "error";
}

/**
 * Returns true when the active route is a proctored exam screen where
 * automatic feedback triggers must remain paused.
 */
export function isExamRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname.startsWith("/exam") || pathname === "/alphabet/exam";
}

/**
 * Returns true when the active route is the onboarding/legal consent flow where
 * automatic feedback triggers must remain disabled.
 */
export function isOnboardingRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/onboarding" ||
    pathname.startsWith("/onboarding/") ||
    pathname === "/welcome-back" ||
    pathname === "/path-renewed"
  );
}

const EXACT_SCREEN_LABELS: Record<string, string> = {
  "/": "Start",
  "/(tabs)": "Start",
  "/(tabs)/index": "Start",
  "/learn": "Leerpad",
  "/(tabs)/learn": "Leerpad",
  "/review": "Oefenen",
  "/(tabs)/review": "Oefenen",
  "/dictionary": "Naslag",
  "/(tabs)/dictionary": "Naslag",
  "/dictionary/write": "Schrijfoefening",
  "/stats": "Voortgang",
  "/(tabs)/stats": "Voortgang",
  "/settings": "Instellingen",
  "/settings/about": "Over Zayto en bronnen",
  "/settings/licenses": "Open-source licenties",
  "/onboarding": "Kennismaking",
  "/welcome-back": "Welkom terug",
  "/path-renewed": "Leerpad vernieuwd",
  "/review-session": "Oefensessie",
  "/alphabet": "Het schrift",
  "/alphabet/practice": "Schrift oefenen",
  "/alphabet/write": "Letters schrijven",
  "/alphabet/exam": "Schrifttoets",
  "/reading": "Leesteksten",
};

/**
 * Maps raw Expo Router pathnames to friendly Dutch screen labels for the
 * learner-facing feedback UI, while preserving raw paths for Sentry telemetry.
 */
export function formatFeedbackScreenName(pathname: string | null | undefined): string {
  if (!pathname) return "Zayto";
  const normalized = pathname.split("?")[0].replace(/\/+$/, "") || "/";

  if (normalized in EXACT_SCREEN_LABELS) {
    return EXACT_SCREEN_LABELS[normalized];
  }

  if (normalized.startsWith("/lesson/")) {
    const slug = normalized.slice("/lesson/".length);
    const numMatch = slug.match(/lesson_0*(\d+)/i);
    return numMatch ? `Les ${numMatch[1]}` : "Les";
  }

  if (normalized.startsWith("/alphabet/lesson/")) return "Schriftles";
  if (normalized.startsWith("/reading/exercises/")) return "Leesoefeningen";
  if (normalized.startsWith("/reading/")) return "Leestekst";
  if (normalized.startsWith("/surcofo/")) return "Surcofo";
  if (normalized.startsWith("/exam/")) return "Toets";

  return "Zayto";
}
