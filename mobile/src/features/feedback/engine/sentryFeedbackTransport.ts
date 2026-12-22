import { FeedbackCategory } from "../../../core/db/repositories";
import { BreadcrumbEntry, FeedbackRuntimeContext } from "../model/feedbackTypes";
import { normalizeStudyFeedbackContext } from "../model/breadcrumbTracker";

export interface SentryFeedbackPayload {
  id: string;
  category: FeedbackCategory;
  message: string;
  route: string;
  context: FeedbackRuntimeContext | null;
  breadcrumbs: BreadcrumbEntry[];
  screenshotBytes: Uint8Array | null;
}

export interface ParsedSentryDsn {
  endpointUrl: string;
  publicKey: string;
  projectId: string;
}

export interface FeedbackEnvelopeMetadata {
  dsn: string;
  environment: string;
  release: string;
  eventId?: string;
  sentAtIso?: string;
  timestampSec?: number;
}

const ENVELOPE_TIMEOUT_MS = 15000;
const SDK_NAME = "zayto-feedback-envelope";
const SDK_VERSION = "1.0.0";
const HEX_32_RE = /^[0-9a-f]{32}$/;

/**
 * Parses a Sentry DSN into an envelope ingest URL using query-parameter auth
 * so Web requests avoid custom X-Sentry-Auth CORS preflight failures.
 */
export function parseSentryDsn(rawDsn: string): ParsedSentryDsn | null {
  const trimmed = rawDsn.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const publicKey = parsed.username.trim();
  const host = parsed.host.trim();
  const projectId = parsed.pathname.replace(/^\/+|\/+$/g, "").trim();

  if (!publicKey || !host || !projectId || !/^[A-Za-z0-9_-]+$/.test(projectId)) {
    return null;
  }

  const endpointUrl =
    `${parsed.protocol}//${host}/api/${encodeURIComponent(projectId)}/envelope/` +
    `?sentry_key=${encodeURIComponent(publicKey)}&sentry_version=7`;

  return { endpointUrl, publicKey, projectId };
}

/**
 * Generates a 32-character lowercase hexadecimal Sentry event ID without hyphens.
 */
export function generateSentryEventId(): string {
  const bytes = new Uint8Array(16);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function encodeUtf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let totalLength = 0;
  for (const chunk of chunks) {
    totalLength += chunk.byteLength;
  }
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function formatBreadcrumbTrail(breadcrumbs: BreadcrumbEntry[]): string {
  return breadcrumbs
    .slice(-25)
    .map((b) => {
      const time = new Date(b.ts).toISOString().slice(11, 19);
      return `[${time}] ${b.screen} -> ${b.action}${b.detail ? ` (${b.detail})` : ""}`;
    })
    .join("\n");
}

function buildFeedbackTags(
  payload: SentryFeedbackPayload,
  studyCtx: ReturnType<typeof normalizeStudyFeedbackContext>,
  hasTrail: boolean
): Record<string, string> {
  const tags: Record<string, string> = {
    feedback_id: payload.id,
    feedback_category: payload.category,
    feedback_route: payload.route,
    feedback_trail_included: hasTrail ? "yes" : "no",
  };
  if (payload.context?.contentVersion) {
    tags.content_version = payload.context.contentVersion;
  }
  if (studyCtx.lessonId) tags.lesson_id = studyCtx.lessonId;
  if (studyCtx.wordId) tags.word_id = studyCtx.wordId;
  if (studyCtx.sentenceId) tags.sentence_id = studyCtx.sentenceId;
  if (studyCtx.letterId) tags.letter_id = studyCtx.letterId;
  if (studyCtx.stepType) tags.step_type = studyCtx.stepType;
  return tags;
}

/**
 * Serializes a voluntary feedback payload (and optional JPEG attachment) into a
 * Sentry Feedback v2 envelope using exact UTF-8 byte lengths.
 */
export function buildFeedbackEnvelopeBytes(
  payload: SentryFeedbackPayload,
  metadata: FeedbackEnvelopeMetadata
): Uint8Array {
  const eventId =
    metadata.eventId && HEX_32_RE.test(metadata.eventId)
      ? metadata.eventId
      : generateSentryEventId();
  const sentAt = metadata.sentAtIso ?? new Date().toISOString();
  const timestamp = metadata.timestampSec ?? Date.now() / 1000;
  const hasTrail = payload.breadcrumbs.length > 0;
  const studyCtx = normalizeStudyFeedbackContext(payload.context?.studyContext);
  const formattedMessage = `[${payload.category.toUpperCase()}] ${payload.message}`;

  const eventBody: Record<string, unknown> = {
    event_id: eventId,
    type: "feedback",
    level: "info",
    platform: "javascript",
    timestamp,
    release: metadata.release,
    environment: metadata.environment,
    sdk: { name: SDK_NAME, version: SDK_VERSION },
    tags: buildFeedbackTags(payload, studyCtx, hasTrail),
    contexts: {
      feedback: {
        name: `Zayto (${payload.category})`,
        message: formattedMessage,
      },
      zayto_feedback: {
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
        breadcrumbTrail: hasTrail
          ? formatBreadcrumbTrail(payload.breadcrumbs)
          : "(not included: user declined consent)",
      },
    },
  };

  if (hasTrail) {
    eventBody.breadcrumbs = payload.breadcrumbs.slice(-25).map((entry) => ({
      category: entry.kind,
      message: entry.detail ? `${entry.action}: ${entry.detail}` : entry.action,
      data: { screen: entry.screen },
      level: entry.kind === "error" ? "error" : "info",
      timestamp: entry.ts / 1000,
    }));
  }

  const envelopeHeader = {
    event_id: eventId,
    sent_at: sentAt,
    dsn: metadata.dsn,
    sdk: { name: SDK_NAME, version: SDK_VERSION },
  };

  const eventBytes = encodeUtf8(JSON.stringify(eventBody));
  const eventHeader = {
    type: "feedback",
    length: eventBytes.byteLength,
    content_type: "application/json",
  };

  const chunks: Uint8Array[] = [
    encodeUtf8(`${JSON.stringify(envelopeHeader)}\n`),
    encodeUtf8(`${JSON.stringify(eventHeader)}\n`),
    eventBytes,
  ];

  if (payload.screenshotBytes && payload.screenshotBytes.byteLength > 0) {
    const attachmentHeader = {
      type: "attachment",
      length: payload.screenshotBytes.byteLength,
      filename: `zayto-feedback-${payload.id.slice(0, 8)}.jpg`,
      content_type: "image/jpeg",
    };
    chunks.push(encodeUtf8(`\n${JSON.stringify(attachmentHeader)}\n`), payload.screenshotBytes);
  }

  chunks.push(encodeUtf8("\n"));
  return concatUint8Arrays(chunks);
}

/**
 * Posts a voluntary feedback envelope directly to Sentry's ingest endpoint
 * without initializing the @sentry/react-native SDK.
 */
export async function postFeedbackEnvelope(
  rawDsn: string,
  payload: SentryFeedbackPayload,
  metadata: { environment: string; release: string; timeoutMs?: number }
): Promise<void> {
  const parsed = parseSentryDsn(rawDsn);
  if (!parsed) {
    throw new Error("Invalid Sentry DSN.");
  }

  const envelopeBytes = buildFeedbackEnvelopeBytes(payload, {
    dsn: rawDsn.trim(),
    environment: metadata.environment,
    release: metadata.release,
  });

  const controller = new AbortController();
  const timeoutMs = metadata.timeoutMs ?? ENVELOPE_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(parsed.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
      },
      body: toExactArrayBuffer(envelopeBytes),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Sentry envelope upload failed with HTTP ${response.status}.`);
    }
  } finally {
    clearTimeout(timeoutId);
  }
}
