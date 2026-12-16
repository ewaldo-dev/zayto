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
  readFeedbackScreenshotBytes,
} from "./feedbackStorage";
import {
  flushSentryTransport,
  isSentryConfigured,
  SendFeedbackOptions,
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
    | "countPending"
    | "countFailedPermanent"
    | "retryFailed"
    | "claimForSending"
    | "markSent"
    | "markFailed"
    | "resetStuckSending"
    | "pruneOldEntries"
  >;
  isConfigured: () => boolean;
  isOnline: () => Promise<boolean>;
  sendToSentry: (payload: SentryFeedbackPayload, options?: SendFeedbackOptions) => Promise<void>;
  flushSentry?: () => Promise<void>;
  persistScreenshot: (
    tempUri: string,
    feedbackId: string
  ) => string | null | Promise<string | null>;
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
 * and flushes queued reports + screenshots to Sentry once connectivity is available.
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
    const pendingCount = this.deps.repository.countPending(MAX_FEEDBACK_ATTEMPTS);
    const failedCount = this.deps.repository.countFailedPermanent(MAX_FEEDBACK_ATTEMPTS);
    this.deps.onPendingCountChange?.(pendingCount);
    this.deps.onQueueStatusChange?.({ pendingCount, failedCount });
    return pendingCount;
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

    if (input.includeScreenshot && input.tempScreenshotUri) {
      persistedUri = await this.deps.persistScreenshot(input.tempScreenshotUri, id);
    } else if (input.tempScreenshotUri) {
      this.deps.deleteScreenshot(input.tempScreenshotUri);
    }

    const row = this.deps.repository.enqueue({
      id,
      category: input.category,
      message: input.message,
      route: input.route,
      contextJson: JSON.stringify(input.context),
      breadcrumbsJson: JSON.stringify(input.breadcrumbs),
      screenshotUri: persistedUri,
      includeScreenshot: input.includeScreenshot && Boolean(persistedUri),
    });

    this.notifyPendingCount();

    if (!this.deps.isConfigured()) {
      return { id: row.id, delivery: "queued_unconfigured" };
    }

    const online = await this.deps.isOnline();
    if (!online) {
      return { id: row.id, delivery: "queued_offline" };
    }

    const delivered = await this.deliverSingleRow(row);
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
    if (this.isFlushing || !this.deps.isConfigured()) {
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
      const deferFlush = Boolean(this.deps.flushSentry) && pendingRows.length > 1;
      const queuedRows: FeedbackOutboxRow[] = [];

      for (const row of pendingRows) {
        if (deferFlush) {
          const queued = await this.queueSingleRow(row);
          if (queued) queuedRows.push(row);
        } else {
          const ok = await this.deliverSingleRow(row);
          if (ok) sentCount += 1;
        }
      }

      if (deferFlush && queuedRows.length > 0 && this.deps.flushSentry) {
        try {
          await this.deps.flushSentry();
          for (const row of queuedRows) {
            const oldUri = row.screenshotUri;
            this.deps.repository.markSent(row.id);
            if (oldUri) {
              this.deps.deleteScreenshot(oldUri);
            }
            sentCount += 1;
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          for (const row of queuedRows) {
            this.deps.repository.markFailed(row.id, errMsg);
          }
        }
      }
    } finally {
      this.isFlushing = false;
      this.notifyPendingCount();
    }

    return sentCount;
  }

  private async queueSingleRow(row: FeedbackOutboxRow): Promise<boolean> {
    if (!this.deps.repository.claimForSending(row.id)) {
      return false;
    }

    try {
      const payload = await this.buildSentryPayload(row);
      await this.deps.sendToSentry(payload, { flush: false });
      return true;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.deps.repository.markFailed(row.id, errMsg);
      return false;
    }
  }

  private async deliverSingleRow(row: FeedbackOutboxRow): Promise<boolean> {
    if (!this.deps.repository.claimForSending(row.id)) {
      return false;
    }

    try {
      const payload = await this.buildSentryPayload(row);
      await this.deps.sendToSentry(payload, { flush: true });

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

  private async buildSentryPayload(row: FeedbackOutboxRow): Promise<SentryFeedbackPayload> {
    const screenshotBytes =
      row.includeScreenshot === 1 && row.screenshotUri
        ? await this.deps.readScreenshotBytes(row.screenshotUri)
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
  isConfigured: isSentryConfigured,
  isOnline: defaultIsOnline,
  sendToSentry: sendFeedbackToSentry,
  flushSentry: flushSentryTransport,
  persistScreenshot: persistFeedbackScreenshot,
  readScreenshotBytes: readFeedbackScreenshotBytes,
  deleteScreenshot: deleteFeedbackScreenshot,
});
