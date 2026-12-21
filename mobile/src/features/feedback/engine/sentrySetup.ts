import * as Sentry from "@sentry/react-native";
import { FeedbackCategory } from "../../../core/db/repositories";
import { BreadcrumbEntry, FeedbackRuntimeContext } from "../model/feedbackTypes";
import { normalizeStudyFeedbackContext, registerBreadcrumbSink } from "../model/breadcrumbTracker";

let initialized = false;
let configured = false;
let automaticCrashReportingEnabled = false;

export type SentryAppEnvironment = "development" | "preview" | "production";

export interface InitSentryOptions {
  automaticCrashReporting?: boolean;
}

export function resolveSentryEnvironment(
  rawEnv: string | undefined = process.env.EXPO_PUBLIC_APP_ENV,
  isDev: boolean = __DEV__
): SentryAppEnvironment {
  const normalized = (rawEnv ?? "").trim().toLowerCase();
  if (normalized === "development" || normalized === "preview" || normalized === "production") {
    return normalized;
  }
  return isDev ? "development" : "production";
}

export function getSentryDsn(): string {
  return (process.env.EXPO_PUBLIC_SENTRY_DSN ?? "").trim();
}

export function isSentryConfigured(): boolean {
  return configured || getSentryDsn().length > 0;
}

export function isAutomaticCrashReportingEnabled(): boolean {
  return automaticCrashReportingEnabled;
}

/**
 * Forwards caught React ErrorBoundary exceptions to Sentry only when the SDK
 * is initialized and the user has automatic crash reporting enabled.
 */
export function captureUnhandledError(error: unknown, source: "route" | "root"): void {
  if (!configured || !automaticCrashReportingEnabled) {
    return;
  }
  try {
    Sentry.captureException(error, {
      tags: { error_boundary: source },
    });
  } catch (captureErr) {
    console.warn("Failed to capture unhandled error in Sentry:", captureErr);
  }
}

/**
 * Synchronizes Sentry SDK activation with legal consent and the user's crash reporting setting.
 * Never initializes Sentry before legal consent has been recorded or when crash reporting is off.
 * Closes an already-initialized SDK when automatic crash reporting is disabled so native crash
 * handlers stop immediately for the remainder of the session.
 */
export function syncSentryActivation(
  legalAccepted: boolean,
  crashReportingEnabled: boolean
): boolean {
  const allowAutomatic = Boolean(legalAccepted && crashReportingEnabled);
  automaticCrashReportingEnabled = allowAutomatic;
  if (!allowAutomatic) {
    if (configured) {
      initialized = false;
      configured = false;
      void Promise.resolve(Sentry.close()).catch((err) => {
        console.warn("Failed to close Sentry SDK:", err);
      });
    }
    return false;
  }
  return initSentry({ automaticCrashReporting: true });
}

/**
 * Initializes Sentry safely. When EXPO_PUBLIC_SENTRY_DSN is not configured,
 * the app runs normally and queues user feedback locally until configured.
 */
export function initSentry(options: InitSentryOptions = {}): boolean {
  if (typeof options.automaticCrashReporting === "boolean") {
    automaticCrashReportingEnabled = options.automaticCrashReporting;
  }
  if (initialized) return configured;
  initialized = true;

  const dsn = getSentryDsn();
  if (!dsn) {
    configured = false;
    if (__DEV__) {
      console.info(
        "Sentry DSN not configured (EXPO_PUBLIC_SENTRY_DSN is empty). Feedback stays queued locally."
      );
    }
    return false;
  }

  try {
    Sentry.init({
      dsn,
      enabled: true,
      environment: resolveSentryEnvironment(),
      sendDefaultPii: false,
      maxBreadcrumbs: 50,
      enableNativeFramesTracking: false,
      enableNativeCrashHandling: automaticCrashReportingEnabled,
      beforeSend(event) {
        const eventType = (event as { type?: string }).type;
        if (!automaticCrashReportingEnabled && eventType !== "feedback") {
          return null;
        }
        return event;
      },
    });

    registerBreadcrumbSink((entry) => {
      if (!automaticCrashReportingEnabled) return;
      Sentry.addBreadcrumb({
        category: entry.kind,
        message: entry.detail ? `${entry.action}: ${entry.detail}` : entry.action,
        data: { screen: entry.screen },
        level: entry.kind === "error" ? "error" : "info",
        timestamp: entry.ts / 1000,
      });
    });

    configured = true;
    return true;
  } catch (err) {
    console.warn("Failed to initialize Sentry SDK:", err);
    configured = false;
    return false;
  }
}

export function resetSentrySetupForTests(): void {
  initialized = false;
  configured = false;
  automaticCrashReportingEnabled = false;
}

export interface SentryFeedbackPayload {
  id: string;
  category: FeedbackCategory;
  message: string;
  route: string;
  context: FeedbackRuntimeContext | null;
  breadcrumbs: BreadcrumbEntry[];
  screenshotBytes: Uint8Array | null;
}

export interface SendFeedbackOptions {
  flush?: boolean;
}

/**
 * Flushes the Sentry transport queue and throws if delivery times out.
 */
export async function flushSentryTransport(): Promise<void> {
  if (!configured) {
    throw new Error("Sentry is not configured.");
  }
  const flushed = await Sentry.flush();
  if (!flushed) {
    throw new Error("Sentry transport flush timed out.");
  }
}

/**
 * Sends a queued feedback entry and optional JPEG screenshot to Sentry.
 */
export async function sendFeedbackToSentry(
  payload: SentryFeedbackPayload,
  options: SendFeedbackOptions = {}
): Promise<void> {
  if (!configured) {
    initSentry({ automaticCrashReporting: automaticCrashReportingEnabled });
  }
  if (!configured) {
    throw new Error("Sentry is not configured.");
  }

  const attachments = payload.screenshotBytes
    ? [
        {
          filename: `zayto-feedback-${payload.id.slice(0, 8)}.jpg`,
          data: payload.screenshotBytes,
          contentType: "image/jpeg",
        },
      ]
    : undefined;

  const hasTrail = payload.breadcrumbs.length > 0;
  const trailLines = hasTrail
    ? payload.breadcrumbs
        .slice(-25)
        .map((b) => {
          const time = new Date(b.ts).toISOString().slice(11, 19);
          return `[${time}] ${b.screen} -> ${b.action}${b.detail ? ` (${b.detail})` : ""}`;
        })
        .join("\n")
    : "";

  const formattedMessage = `[${payload.category.toUpperCase()}] ${payload.message}`;

  Sentry.withScope((scope) => {
    if (!hasTrail) {
      scope.clearBreadcrumbs();
      scope.addEventProcessor((event) => {
        delete event.breadcrumbs;
        return event;
      });
    }
    scope.setTag("feedback_id", payload.id);
    scope.setTag("feedback_category", payload.category);
    scope.setTag("feedback_route", payload.route);
    scope.setTag("feedback_trail_included", hasTrail ? "yes" : "no");
    if (payload.context?.contentVersion) {
      scope.setTag("content_version", payload.context.contentVersion);
    }
    const studyCtx = normalizeStudyFeedbackContext(payload.context?.studyContext);
    if (studyCtx.lessonId) {
      scope.setTag("lesson_id", studyCtx.lessonId);
    }
    if (studyCtx.wordId) {
      scope.setTag("word_id", studyCtx.wordId);
    }
    if (studyCtx.sentenceId) {
      scope.setTag("sentence_id", studyCtx.sentenceId);
    }
    if (studyCtx.letterId) {
      scope.setTag("letter_id", studyCtx.letterId);
    }
    if (studyCtx.stepType) {
      scope.setTag("step_type", studyCtx.stepType);
    }

    scope.setContext("zayto_feedback", {
      route: payload.route,
      category: payload.category,
      appVersion: payload.context?.appVersion,
      contentVersion: payload.context?.contentVersion,
      platform: payload.context?.platform,
      platformVersion: payload.context?.platformVersion,
      screenWidth: payload.context?.screenWidth,
      screenHeight: payload.context?.screenHeight,
      lessonId: studyCtx.lessonId,
      wordId: studyCtx.wordId,
      sentenceId: studyCtx.sentenceId,
      letterId: studyCtx.letterId,
      stepType: studyCtx.stepType,
      breadcrumbTrail: hasTrail ? trailLines : "(not included: user declined consent)",
    });

    Sentry.captureFeedback(
      {
        message: formattedMessage,
        name: `Zayto (${payload.category})`,
      },
      {
        attachments,
      }
    );
  });

  if (options.flush !== false) {
    await flushSentryTransport();
  }
}
