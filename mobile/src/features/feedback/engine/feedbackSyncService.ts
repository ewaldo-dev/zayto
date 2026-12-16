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
import { isSentryConfigured, sendFeedbackToSentry, SentryFeedbackPayload } from "./sentrySetup";

export interface FeedbackSyncDependencies {
  repository: Pick<
    FeedbackRepository,
    | "enqueue"
    | "listDeliverable"
    | "countPending"
    | "markSending"
    | "markSent"
    | "markFailed"
    | "resetStuckSending"
    | "pruneOldEntries"
  >;
  isConfigured: () => boolean;
  isOnline: () => Promise<boolean>;
  sendToSentry: (payload: SentryFeedbackPayload) => Promise<void>;
  persistScreenshot: (
    tempUri: string,
    feedbackId: string
  ) => string | null | Promise<string | null>;
  readScreenshotBytes: (uri: string | null) => Promise<Uint8Array | null>;
  deleteScreenshot: (uri: string | null) => void;
  onPendingCountChange?: (count: number) => void;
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

  public notifyPendingCount(): number {
    const count = this.deps.repository.countPending(MAX_FEEDBACK_ATTEMPTS);
    this.deps.onPendingCountChange?.(count);
    return count;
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

  public async flushPending(): Promise<number> {
    if (this.isFlushing || !this.deps.isConfigured()) {
      return 0;
    }

    const online = await this.deps.isOnline();
    if (!online) {
      return 0;
    }

    this.isFlushing = true;
    let sentCount = 0;

    try {
      const pendingRows = this.deps.repository.listDeliverable(MAX_FEEDBACK_ATTEMPTS, 20);
      for (const row of pendingRows) {
        const ok = await this.deliverSingleRow(row);
        if (ok) sentCount += 1;
      }
    } finally {
      this.isFlushing = false;
      this.notifyPendingCount();
    }

    return sentCount;
  }

  private async deliverSingleRow(row: FeedbackOutboxRow): Promise<boolean> {
    this.deps.repository.markSending(row.id);

    try {
      const screenshotBytes =
        row.includeScreenshot === 1 && row.screenshotUri
          ? await this.deps.readScreenshotBytes(row.screenshotUri)
          : null;

      const context = safeParseJson<FeedbackRuntimeContext | null>(row.contextJson, null);
      const breadcrumbs = safeParseJson<BreadcrumbEntry[]>(row.breadcrumbsJson, []);

      await this.deps.sendToSentry({
        id: row.id,
        category: row.category,
        message: row.message,
        route: row.route,
        context,
        breadcrumbs,
        screenshotBytes,
      });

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
}

export const feedbackSyncService = new FeedbackSyncService({
  repository: feedbackRepository,
  isConfigured: isSentryConfigured,
  isOnline: defaultIsOnline,
  sendToSentry: sendFeedbackToSentry,
  persistScreenshot: persistFeedbackScreenshot,
  readScreenshotBytes: readFeedbackScreenshotBytes,
  deleteScreenshot: deleteFeedbackScreenshot,
});
