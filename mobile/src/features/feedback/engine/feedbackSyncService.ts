import NetInfo, { NetInfoState } from "@react-native-community/netinfo";
import {
  FeedbackCategory,
  FeedbackOutboxRow,
  FeedbackRepository,
  feedbackRepository,
  MAX_FEEDBACK_ATTEMPTS,
} from "../../../core/db/repositories";
import {
  BreadcrumbEntry,
  FeedbackRuntimeContext,
  FeedbackSubmitResult,
} from "../model/feedbackTypes";
import {
  deleteFeedbackScreenshot,
  persistFeedbackScreenshot,
  persistFeedbackScreenshotWithBytes,
  readFeedbackScreenshotBytes,
} from "./feedbackStorage";
import {
  FeedbackDeliveryReadiness,
  getFeedbackDeliveryReadiness,
  sendFeedbackToSentry,
  SentryFeedbackPayload,
} from "./sentrySetup";

export interface FeedbackQueueCounts {
  pendingCount: number;
  failedCount: number;
}

export interface FeedbackSyncDependencies {
  repository: Pick<
    FeedbackRepository,
    | "enqueue"
    | "listDeliverable"
    | "getQueueCounts"
    | "retryFailed"
    | "claimForSending"
    | "markSent"
    | "markFailed"
    | "resetStuckSending"
    | "pruneOldEntries"
  >;
  getReadiness: () => FeedbackDeliveryReadiness;
  isOnline: () => Promise<boolean>;
  sendToSentry: (payload: SentryFeedbackPayload) => Promise<void>;
  persistScreenshot: (
    tempUri: string,
    feedbackId: string
  ) => string | null | Promise<string | null>;
  persistScreenshotWithBytes?: (
    tempUri: string,
    feedbackId: string
  ) => Promise<{ uri: string; bytes: Uint8Array } | null>;
  readScreenshotBytes: (uri: string | null) => Promise<Uint8Array | null>;
  deleteScreenshot: (uri: string | null) => void;
  onPendingCountChange?: (count: number) => void;
  onQueueStatusChange?: (counts: FeedbackQueueCounts) => void;
}

export interface SubmitFeedbackInput {
  category: FeedbackCategory;
  message: string;
  route: string;
  context: FeedbackRuntimeContext;
  breadcrumbs: BreadcrumbEntry[];
  tempScreenshotUri: string | null;
  includeScreenshot: boolean;
}

function generateFeedbackId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `fb_${Date.now().toString(36)}_${rand}`;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function defaultIsOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return Boolean(state.isConnected && state.isInternetReachable !== false);
  } catch {
    return false;
  }
}

/**
 * Offline-first outbox coordinator that persists user feedback in SQLite
 * and delivers queued reports directly via Sentry's envelope endpoint per item.
 */
export class FeedbackSyncService {
  private readonly deps: FeedbackSyncDependencies;
  private isFlushing = false;
  private unsubscribeNetInfo: (() => void) | null = null;

  constructor(deps: FeedbackSyncDependencies) {
    this.deps = deps;
  }

  public setPendingCountListener(listener: ((count: number) => void) | undefined): void {
    this.deps.onPendingCountChange = listener;
  }

  public setQueueStatusListener(
    listener: ((counts: FeedbackQueueCounts) => void) | undefined
  ): void {
    this.deps.onQueueStatusChange = listener;
  }

  public notifyPendingCount(): number {
    const counts = this.deps.repository.getQueueCounts(MAX_FEEDBACK_ATTEMPTS);
    this.deps.onPendingCountChange?.(counts.pendingCount);
    this.deps.onQueueStatusChange?.(counts);
    return counts.pendingCount;
  }

  public initializeStartup(): void {
    try {
      this.deps.repository.resetStuckSending();
      const staleUris = this.deps.repository.pruneOldEntries();
      for (const uri of staleUris) {
        this.deps.deleteScreenshot(uri);
      }
      this.notifyPendingCount();
    } catch (err) {
      console.warn("Failed to run feedback outbox startup cleanup:", err);
    }
  }

  public startNetworkSync(): void {
    if (this.unsubscribeNetInfo) return;
    this.unsubscribeNetInfo = NetInfo.addEventListener((state: NetInfoState) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        void this.flushPending();
      }
    });
  }

  public stopNetworkSync(): void {
    if (this.unsubscribeNetInfo) {
      this.unsubscribeNetInfo();
      this.unsubscribeNetInfo = null;
    }
  }

  public async submit(input: SubmitFeedbackInput): Promise<FeedbackSubmitResult> {
    const id = generateFeedbackId();
    let persistedUri: string | null = null;
    let cachedScreenshotBytes: Uint8Array | null = null;

    if (input.includeScreenshot && input.tempScreenshotUri) {
      if (this.deps.persistScreenshotWithBytes) {
        const persisted = await this.deps.persistScreenshotWithBytes(input.tempScreenshotUri, id);
        if (persisted) {
          persistedUri = persisted.uri;
          cachedScreenshotBytes = persisted.bytes;
        }
      } else {
        persistedUri = await this.deps.persistScreenshot(input.tempScreenshotUri, id);
      }
    }

    let row: FeedbackOutboxRow;
    try {
      row = this.deps.repository.enqueue({
        id,
        category: input.category,
        message: input.message,
        route: input.route,
        contextJson: JSON.stringify(input.context),
        breadcrumbsJson: JSON.stringify(input.breadcrumbs),
        screenshotUri: persistedUri,
        includeScreenshot: input.includeScreenshot && Boolean(persistedUri),
      });
    } catch (err) {
      // Keep the temporary screenshot so the caller can retry the same report.
      if (persistedUri) {
        this.deps.deleteScreenshot(persistedUri);
      }
      throw err;
    }
    if (input.tempScreenshotUri) {
      this.deps.deleteScreenshot(input.tempScreenshotUri);
    }

    this.notifyPendingCount();

    const readiness = this.deps.getReadiness();
    if (readiness === "no_consent") {
      return { id: row.id, delivery: "queued_no_consent" };
    }
    if (readiness === "unconfigured") {
      return { id: row.id, delivery: "queued_unconfigured" };
    }

    const online = await this.deps.isOnline();
    if (!online) {
      return { id: row.id, delivery: "queued_offline" };
    }

    const delivered = await this.deliverSingleRow(row, cachedScreenshotBytes);
    this.notifyPendingCount();
    return {
      id: row.id,
      delivery: delivered ? "sent" : "queued_offline",
    };
  }

  public async retryFailed(): Promise<number> {
    const resetCount = this.deps.repository.retryFailed(MAX_FEEDBACK_ATTEMPTS);
    this.notifyPendingCount();
    if (resetCount === 0) return 0;
    return this.flushPending();
  }

  public async flushPending(): Promise<number> {
    if (this.isFlushing || this.deps.getReadiness() !== "ready") {
      return 0;
    }

    // Lock synchronously before awaiting connectivity so overlapping callers
    // (e.g. startup flush + NetInfo initial emit) cannot double-send queued items.
    this.isFlushing = true;
    let sentCount = 0;

    try {
      const online = await this.deps.isOnline();
      if (!online) {
        return 0;
      }

      const pendingRows = this.deps.repository.listDeliverable(MAX_FEEDBACK_ATTEMPTS, 20);
      for (const row of pendingRows) {
        const ok = await this.deliverSingleRow(row, null);
        if (ok) sentCount += 1;
      }
    } finally {
      this.isFlushing = false;
      this.notifyPendingCount();
    }

    return sentCount;
  }

  private async deliverSingleRow(
    row: FeedbackOutboxRow,
    cachedScreenshotBytes: Uint8Array | null
  ): Promise<boolean> {
    if (!this.deps.repository.claimForSending(row.id)) {
      return false;
    }

    try {
      const payload = await this.buildSentryPayload(row, cachedScreenshotBytes);
      await this.deps.sendToSentry(payload);

      const oldUri = row.screenshotUri;
      this.deps.repository.markSent(row.id);
      if (oldUri) {
        this.deps.deleteScreenshot(oldUri);
      }
      return true;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.deps.repository.markFailed(row.id, errMsg);
      return false;
    }
  }

  private async buildSentryPayload(
    row: FeedbackOutboxRow,
    cachedScreenshotBytes: Uint8Array | null
  ): Promise<SentryFeedbackPayload> {
    const screenshotBytes =
      row.includeScreenshot === 1 && row.screenshotUri
        ? (cachedScreenshotBytes ?? (await this.deps.readScreenshotBytes(row.screenshotUri)))
        : null;

    const context = safeParseJson<FeedbackRuntimeContext | null>(row.contextJson, null);
    const breadcrumbs = safeParseJson<BreadcrumbEntry[]>(row.breadcrumbsJson, []);

    return {
      id: row.id,
      category: row.category,
      message: row.message,
      route: row.route,
      context,
      breadcrumbs,
      screenshotBytes,
    };
  }
}

export const feedbackSyncService = new FeedbackSyncService({
  repository: feedbackRepository,
  getReadiness: getFeedbackDeliveryReadiness,
  isOnline: defaultIsOnline,
  sendToSentry: sendFeedbackToSentry,
  persistScreenshot: persistFeedbackScreenshot,
  persistScreenshotWithBytes: persistFeedbackScreenshotWithBytes,
  readScreenshotBytes: readFeedbackScreenshotBytes,
  deleteScreenshot: deleteFeedbackScreenshot,
});
