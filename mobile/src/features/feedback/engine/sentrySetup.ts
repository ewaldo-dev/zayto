import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import type { ContentSyncFailure } from "../../../db/clientContentSync";
import { registerBreadcrumbSink } from "../model/breadcrumbTracker";
import { postFeedbackEnvelope, SentryFeedbackPayload } from "./sentryFeedbackTransport";

export type { SentryFeedbackPayload };

let initialized = false;
let configured = false;
let automaticCrashReportingEnabled = false;
let legalConsentRecorded = false;
let nativeClosedThisSession = false;
let restartRequiredForCrashReporting = false;
let lifecycleQueue: Promise<void> = Promise.resolve();

export type SentryAppEnvironment = "development" | "preview" | "production";
export type FeedbackDeliveryReadiness = "ready" | "no_consent" | "unconfigured";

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

export function resolveSentryRelease(): string {
  const version = Constants.expoConfig?.version ?? "1.0.0";
  const iosBuild = Constants.expoConfig?.ios?.buildNumber;
  const androidBuild = Constants.expoConfig?.android?.versionCode;
  const build = iosBuild ?? (androidBuild !== undefined ? String(androidBuild) : undefined);
  return build ? `zayto@${version}+${build}` : `zayto@${version}`;
}

export function getSentryDsn(): string {
  return (process.env.EXPO_PUBLIC_SENTRY_DSN ?? "").trim();
}

export function isSentryConfigured(): boolean {
  return getSentryDsn().length > 0;
}

export function isLegalConsentRecorded(): boolean {
  return legalConsentRecorded;
}

export function isAutomaticCrashReportingEnabled(): boolean {
  return automaticCrashReportingEnabled;
}

export function needsRestartForCrashReporting(): boolean {
  return restartRequiredForCrashReporting;
}

export function getFeedbackDeliveryReadiness(): FeedbackDeliveryReadiness {
  if (!legalConsentRecorded) return "no_consent";
  if (!isSentryConfigured()) return "unconfigured";
  return "ready";
}

function enqueueLifecycle(task: () => void | Promise<void>): void {
  lifecycleQueue = lifecycleQueue.then(task).catch((err) => {
    console.warn("Sentry lifecycle transition failed:", err);
  });
}

function closeSentrySdk(): void {
  configured = false;
  registerBreadcrumbSink(null);
  try {
    Sentry.getCurrentScope?.()?.clearBreadcrumbs?.();
  } catch {
    // Ignore scope cleanup errors during shutdown
  }
  enqueueLifecycle(async () => {
    await Sentry.close();
  });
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

const MAX_ERROR_MESSAGE_LENGTH = 200;

/** Keeps the technical cause, without quoted values, paths, or URIs. */
function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/\s+/g, " ")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/(^|\W)(["'`]).*?\2(?!\w)/g, "$1<text>")
    .replace(/\S*[/\\]\S*/g, "<path>")
    .trim()
    .slice(0, MAX_ERROR_MESSAGE_LENGTH);
}

/**
 * Reports a failed content update under the same consent as a crash. It sends a new error, because
 * the original one can hold local paths and database values in its message, cause, and stack.
 */
export function captureContentSyncError(failure: ContentSyncFailure): void {
  if (!configured || !automaticCrashReportingEnabled) {
    return;
  }
  try {
    const { message, code } = (failure.error ?? {}) as { message?: unknown; code?: unknown };
    const report = new Error(
      typeof message === "string" ? sanitizeErrorMessage(message) : "Unknown error"
    );
    report.name = "ContentSyncError";
    const isSafeCode = /^\w{1,64}$/.test(String(code ?? ""));
    Sentry.captureException(report, {
      tags: {
        content_sync_step: failure.step,
        content_version_from: failure.fromVersion,
        content_version_to: failure.toVersion,
        ...(isSafeCode ? { error_code: String(code) } : {}),
      },
    });
  } catch (captureErr) {
    console.warn("Failed to report the content update error in Sentry:", captureErr);
  }
}

/**
 * Synchronizes the optional Sentry crash-reporting SDK with legal consent and user preference.
 * Never initializes Sentry before consent or while automatic crash reporting is off.
 * On withdrawal (ON -> OFF), immediately closes the SDK and marks nativeClosedThisSession
 * so toggling back ON in the same session prompts for an app restart instead of re-initializing.
 */
export function syncSentryActivation(
  legalAccepted: boolean,
  crashReportingEnabled: boolean
): boolean {
  legalConsentRecorded = Boolean(legalAccepted);
  const allowAutomatic = Boolean(legalConsentRecorded && crashReportingEnabled);

  if (!allowAutomatic) {
    automaticCrashReportingEnabled = false;
    restartRequiredForCrashReporting = false;
    if (initialized) {
      nativeClosedThisSession = true;
      closeSentrySdk();
    }
    return false;
  }

  if (nativeClosedThisSession) {
    automaticCrashReportingEnabled = false;
    restartRequiredForCrashReporting = true;
    return false;
  }

  automaticCrashReportingEnabled = true;
  restartRequiredForCrashReporting = false;
  return initSentry();
}

/**
 * Initializes the @sentry/react-native SDK exclusively for automatic crash reporting.
 * Voluntary user feedback uses the direct envelope transport instead.
 */
export function initSentry(): boolean {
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
      release: resolveSentryRelease(),
      sendDefaultPii: false,
      sendClientReports: false,
      maxBreadcrumbs: 50,
      enableNative: true,
      enableNativeCrashHandling: true,
      enableNativeNagger: false,
      enableAutoSessionTracking: false,
      enableNativeFramesTracking: false,
      tracesSampleRate: 0,
      beforeSend(event) {
        if (!automaticCrashReportingEnabled) {
          return null;
        }
        return event;
      },
      beforeBreadcrumb(breadcrumb) {
        if (!automaticCrashReportingEnabled) {
          return null;
        }
        return breadcrumb;
      },
      beforeSendTransaction() {
        return null;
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
  legalConsentRecorded = false;
  nativeClosedThisSession = false;
  restartRequiredForCrashReporting = false;
  lifecycleQueue = Promise.resolve();
  registerBreadcrumbSink(null);
}

/**
 * Sends a queued feedback entry and optional JPEG screenshot directly to Sentry's
 * envelope endpoint so voluntary feedback never depends on the crash-reporting SDK.
 */
export async function sendFeedbackToSentry(payload: SentryFeedbackPayload): Promise<void> {
  if (!legalConsentRecorded) {
    throw new Error("Legal consent has not been recorded.");
  }
  const dsn = getSentryDsn();
  if (!dsn) {
    throw new Error("Sentry is not configured.");
  }
  await postFeedbackEnvelope(dsn, payload, {
    environment: resolveSentryEnvironment(),
    release: resolveSentryRelease(),
  });
}
