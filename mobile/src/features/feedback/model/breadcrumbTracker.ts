import { BreadcrumbEntry, BreadcrumbKind, StudyFeedbackContext } from "./feedbackTypes";

export const MAX_BREADCRUMBS = 40;
const MAX_FIELD_LEN = 120;

export type BreadcrumbSink = (entry: BreadcrumbEntry) => void;

let ringBuffer: BreadcrumbEntry[] = [];
let currentScreen = "/";
let activeStudyContext: StudyFeedbackContext = {};
let externalSink: BreadcrumbSink | null = null;

function sanitizeText(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_FIELD_LEN);
}

function pushEntry(entry: BreadcrumbEntry): void {
  ringBuffer.push(entry);
  if (ringBuffer.length > MAX_BREADCRUMBS) {
    ringBuffer = ringBuffer.slice(ringBuffer.length - MAX_BREADCRUMBS);
  }
  if (externalSink) {
    try {
      externalSink(entry);
    } catch {
      // Never let telemetry sinks break app flow
    }
  }
}

export function registerBreadcrumbSink(sink: BreadcrumbSink | null): void {
  externalSink = sink;
}

export function recordNavigationBreadcrumb(pathname: string, nowMs: number = Date.now()): void {
  const cleanScreen = sanitizeText(pathname) || "/";
  if (cleanScreen === currentScreen && ringBuffer.length > 0) {
    return;
  }
  currentScreen = cleanScreen;
  pushEntry({
    ts: nowMs,
    kind: "navigation",
    screen: cleanScreen,
    action: "screen_view",
  });
}

export function recordActionBreadcrumb(
  action: string,
  detail?: string,
  kind: BreadcrumbKind = "action",
  nowMs: number = Date.now()
): void {
  const cleanAction = sanitizeText(action);
  if (!cleanAction) return;
  const cleanDetail = sanitizeText(detail);
  pushEntry({
    ts: nowMs,
    kind,
    screen: currentScreen,
    action: cleanAction,
    ...(cleanDetail ? { detail: cleanDetail } : {}),
  });
}

/**
 * Sanitizes study feedback context and strips placeholder wordId whenever
 * stepType is "dialogue_listen" so callers and replayed outbox entries stay honest.
 */
export function normalizeStudyFeedbackContext(
  ctx: StudyFeedbackContext | null | undefined
): StudyFeedbackContext {
  if (!ctx) return {};
  const lessonId = sanitizeText(ctx.lessonId);
  const wordId = sanitizeText(ctx.wordId);
  const sentenceId = sanitizeText(ctx.sentenceId);
  const letterId = sanitizeText(ctx.letterId);
  const stepType = sanitizeText(ctx.stepType);
  const isDialogue = stepType === "dialogue_listen";

  return {
    ...(lessonId ? { lessonId } : {}),
    ...(!isDialogue && wordId ? { wordId } : {}),
    ...(sentenceId ? { sentenceId } : {}),
    ...(letterId ? { letterId } : {}),
    ...(stepType ? { stepType } : {}),
  };
}

export function setActiveStudyContext(ctx: StudyFeedbackContext): void {
  activeStudyContext = normalizeStudyFeedbackContext(ctx);
}

export function clearActiveStudyContext(): void {
  activeStudyContext = {};
}

export function getActiveStudyContext(): StudyFeedbackContext {
  return { ...activeStudyContext };
}

export function getCurrentTrackedScreen(): string {
  return currentScreen;
}

export function getBreadcrumbsSnapshot(): BreadcrumbEntry[] {
  return ringBuffer.map((entry) => ({ ...entry }));
}

export function resetBreadcrumbTracker(): void {
  ringBuffer = [];
  currentScreen = "/";
  activeStudyContext = {};
}
