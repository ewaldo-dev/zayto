import type { EventSubscription } from "expo";
import { setAudioModeAsync } from "expo-audio";
import type { Directory } from "expo-file-system";
import { Platform } from "react-native";
import { triggerSelectionHaptic } from "../core/utils/hapticsUtils";
import {
  createAndStartManagedPlayer,
  disposeCreatedPlayer,
  disposeManagedAudioPlayer,
  type ManagedAudioPlayer,
  releaseWebAudioElement,
  removeAudioSubscription,
} from "./audioPlayerAdapter";
import { ensureAudioCacheDir, resolveAudioSourceUri } from "./audioSourceResolver";

export {
  isAllowedRemoteAudioUrl,
  isDevLocalAudioEnabled,
  isRemoteAudioFallbackAllowed,
  resolveAudioCacheKey,
  resolveDevLocalAudioUrl,
  sanitizeCacheKey,
} from "./audioSourceResolver";

export type AudioPlaybackStatus = "idle" | "loading" | "playing" | "paused" | "error";

export type AudioSettlementReason = "finished" | "error" | "stopped" | "preempted";

export interface PlayPronunciationOptions {
  onFinished?: () => void;
  onSettled?: (reason: AudioSettlementReason) => void;
  ownerToken?: symbol;
}

export interface AudioPlaybackSnapshot {
  activeItemId: string | null;
  status: AudioPlaybackStatus;
  errorItemId: string | null;
}

type AudioStateListener = () => void;

const IDLE_SNAPSHOT: AudioPlaybackSnapshot = {
  activeItemId: null,
  status: "idle",
  errorItemId: null,
};

function invokeSettlementSafely(
  callback: ((reason: AudioSettlementReason) => void) | null,
  reason: AudioSettlementReason
): void {
  if (!callback) return;
  try {
    callback(reason);
  } catch (error) {
    console.warn(`Audio settlement callback threw for reason '${reason}':`, error);
  }
}

export class SuraytAudioManager {
  private currentPlayer: ManagedAudioPlayer | null = null;
  private playerSubscription: EventSubscription | null = null;
  private previewPlayer: ManagedAudioPlayer | null = null;
  private previewSubscription: EventSubscription | null = null;
  private isConfigured = false;
  private cacheDir: Directory | null = null;
  private activeRequestId = 0;
  private previewRequestId = 0;
  private activeOwnerToken: symbol | null = null;
  private activeSettlementCallback: ((reason: AudioSettlementReason) => void) | null = null;
  private currentPlaybackRate = 1.0;
  private appliedPlaybackRate = 1.0;
  private notifiedPlaybackRate = 1.0;
  private state: AudioPlaybackSnapshot = IDLE_SNAPSHOT;
  private listeners = new Set<AudioStateListener>();

  public getPlaybackState = (): AudioPlaybackSnapshot => {
    return this.state;
  };

  /** Requested rate of the active clip; subscribers are notified when it changes. */
  public getPlaybackRate = (): number => {
    return this.currentPlaybackRate;
  };

  public subscribe = (listener: AudioStateListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private setState(next: AudioPlaybackSnapshot): void {
    if (
      this.state.activeItemId === next.activeItemId &&
      this.state.status === next.status &&
      this.state.errorItemId === next.errorItemId &&
      this.notifiedPlaybackRate === this.currentPlaybackRate
    ) {
      return;
    }
    this.state = next;
    this.notifiedPlaybackRate = this.currentPlaybackRate;
    for (const listener of this.listeners) {
      listener();
    }
  }

  private settleActiveRequest(reason: AudioSettlementReason): void {
    const callback = this.activeSettlementCallback;
    this.activeSettlementCallback = null;
    this.activeOwnerToken = null;
    invokeSettlementSafely(callback, reason);
  }

  private disposeCurrentPlayer(): void {
    const sub = this.playerSubscription;
    this.playerSubscription = null;
    removeAudioSubscription(sub);

    const managed = this.currentPlayer;
    this.currentPlayer = null;
    if (managed) {
      disposeManagedAudioPlayer(managed);
    }
  }

  private disposePreviewPlayer(): void {
    const sub = this.previewSubscription;
    this.previewSubscription = null;
    removeAudioSubscription(sub);

    const managed = this.previewPlayer;
    this.previewPlayer = null;
    if (managed) {
      disposeManagedAudioPlayer(managed);
    }
  }

  /**
   * Stops any active one-shot preview clip without disturbing the main (possibly paused) player.
   */
  public stopPreview(): void {
    this.previewRequestId += 1;
    this.disposePreviewPlayer();
  }

  /**
   * Plays a one-shot preview clip (e.g. a word gloss inside a modal) on a separate player
   * so a paused story or reading clip stays alive for exact resume().
   */
  public async playPreview(
    itemId: string,
    remoteAudioUrl?: string | null,
    playbackRate = 1.0,
    fallbackAudioUrl?: string | null
  ): Promise<boolean> {
    const requestId = ++this.previewRequestId;
    this.disposePreviewPlayer();
    try {
      await this.ensureConfigured();
      if (requestId !== this.previewRequestId) return false;

      let sourceUri = await resolveAudioSourceUri(this.cacheDir, itemId, remoteAudioUrl);
      if (requestId !== this.previewRequestId) return false;
      if (!sourceUri && fallbackAudioUrl && fallbackAudioUrl !== remoteAudioUrl) {
        sourceUri = await resolveAudioSourceUri(this.cacheDir, `${itemId}_alt`, fallbackAudioUrl);
        if (requestId !== this.previewRequestId) return false;
      }
      if (!sourceUri) return false;

      const created = await createAndStartManagedPlayer(sourceUri, playbackRate, {
        isCurrent: () => requestId === this.previewRequestId,
        onFinished: () => this.disposePreviewPlayer(),
        onError: () => this.disposePreviewPlayer(),
      });
      if (!created) return false;
      if (requestId !== this.previewRequestId) {
        disposeCreatedPlayer(created);
        return false;
      }
      this.previewPlayer = created.managed;
      this.previewSubscription = created.subscription;
      return true;
    } catch {
      if (requestId === this.previewRequestId) {
        this.disposePreviewPlayer();
      }
      return false;
    }
  }

  /**
   * Stops any active or pending audio playback and resets playback state to idle.
   */
  public stop(): void {
    this.activeRequestId += 1;
    const prevCallback = this.activeSettlementCallback;
    this.activeSettlementCallback = null;
    this.activeOwnerToken = null;
    this.stopPreview();
    this.disposeCurrentPlayer();
    this.setState(IDLE_SNAPSHOT);
    invokeSettlementSafely(prevCallback, "stopped");
  }

  /**
   * Stops playback only if the currently active request matches `ownerToken`.
   * Prevents one component from interrupting audio started by another component.
   */
  public stopOwned(ownerToken: symbol): boolean {
    if (this.activeOwnerToken !== ownerToken) {
      return false;
    }
    this.stop();
    return true;
  }

  /**
   * Pauses the currently playing clip while keeping the underlying player alive
   * so resume() continues from the exact timestamp. Cancels pending loads cleanly.
   */
  public pause(): boolean {
    if (this.state.status === "loading") {
      this.stop();
      return false;
    }
    if (!this.currentPlayer || this.state.status !== "playing" || !this.state.activeItemId) {
      return false;
    }
    try {
      if (this.currentPlayer.kind === "native") {
        this.currentPlayer.player.pause();
      } else {
        this.currentPlayer.audio.pause();
      }
      this.setState({
        activeItemId: this.state.activeItemId,
        status: "paused",
        errorItemId: null,
      });
      return true;
    } catch (error) {
      console.warn(`Failed to pause audio for '${this.state.activeItemId}':`, error);
      this.stop();
      return false;
    }
  }

  /**
   * Updates the desired playback rate. Applies immediately ONLY while actively playing
   * so native players (notably AVPlayer on iOS) never auto-start while paused.
   * When paused, the stored rate is applied inside resume(). Subscribers only hear about it
   * while a clip loads or plays; otherwise the next status change carries the new rate.
   */
  public setPlaybackRate(rate: number): void {
    this.currentPlaybackRate = rate;
    if (this.state.status === "loading" || this.state.status === "playing") {
      this.setState({ ...this.state });
    }
    if (!this.currentPlayer || this.state.status !== "playing") {
      return;
    }
    try {
      if (this.currentPlayer.kind === "web") {
        this.currentPlayer.audio.playbackRate = rate;
        this.appliedPlaybackRate = rate;
      } else if (rate !== this.appliedPlaybackRate) {
        this.currentPlayer.player.setPlaybackRate(rate);
        this.appliedPlaybackRate = rate;
      }
    } catch (error) {
      console.warn("Failed to update playback rate:", error);
    }
  }

  /**
   * Resumes a paused audio clip from its exact position, applying any rate change
   * queued while paused. Returns false if no paused player is available.
   */
  public async resume(rateOverride?: number): Promise<boolean> {
    this.stopPreview();
    if (!this.currentPlayer || this.state.status !== "paused" || !this.state.activeItemId) {
      return false;
    }
    const managed = this.currentPlayer;
    const itemId = this.state.activeItemId;
    const requestId = this.activeRequestId;
    const targetRate = rateOverride ?? this.currentPlaybackRate;
    this.currentPlaybackRate = targetRate;

    try {
      if (managed.kind === "web") {
        managed.audio.playbackRate = targetRate;
        await managed.audio.play();
        if (requestId !== this.activeRequestId || this.currentPlayer !== managed) {
          releaseWebAudioElement(managed.audio);
          return false;
        }
      } else {
        if (targetRate !== this.appliedPlaybackRate) {
          managed.player.setPlaybackRate(targetRate);
          this.appliedPlaybackRate = targetRate;
        }
        managed.player.play();
      }
      this.setState({ activeItemId: itemId, status: "playing", errorItemId: null });
      return true;
    } catch (error) {
      console.warn(`Failed to resume audio for '${itemId}':`, error);
      if (requestId === this.activeRequestId) {
        this.disposeCurrentPlayer();
        this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
        this.settleActiveRequest("error");
      }
      return false;
    }
  }

  private async ensureConfigured(): Promise<void> {
    if (this.isConfigured) return;

    if (Platform.OS !== "web") {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
        });
      } catch (err) {
        console.warn("Failed to configure audio mode:", err);
      }
      this.cacheDir = ensureAudioCacheDir();
    }
    this.isConfigured = true;
  }

  /**
   * Toggles pronunciation playback: stops immediately if the same item is already
   * loading or playing (with symmetric selection haptic), otherwise starts playing.
   */
  public async togglePronunciation(
    itemId: string,
    remoteAudioUrl?: string | null,
    playbackRate = 1.0,
    fallbackAudioUrl?: string | null,
    onFinishedOrOptions?: (() => void) | PlayPronunciationOptions
  ): Promise<boolean> {
    if (
      this.state.activeItemId === itemId &&
      (this.state.status === "loading" || this.state.status === "playing")
    ) {
      triggerSelectionHaptic();
      this.stop();
      return false;
    }
    return this.playPronunciation(
      itemId,
      remoteAudioUrl,
      playbackRate,
      fallbackAudioUrl,
      onFinishedOrOptions
    );
  }

  /**
   * Plays pronunciation audio for a word, letter, or sentence with subtle haptic feedback.
   * Automatically falls back to fallbackAudioUrl (audioAltUrl) if the primary source is unavailable.
   * Uses a monotonic request token so overlapping async requests never play out of order.
   */
  public async playPronunciation(
    itemId: string,
    remoteAudioUrl?: string | null,
    playbackRate = 1.0,
    fallbackAudioUrl?: string | null,
    onFinishedOrOptions?: (() => void) | PlayPronunciationOptions
  ): Promise<boolean> {
    const opts =
      typeof onFinishedOrOptions === "function"
        ? { onFinished: onFinishedOrOptions }
        : (onFinishedOrOptions ?? {});
    const settlementCallback =
      opts.onFinished || opts.onSettled
        ? (reason: AudioSettlementReason) => {
            if (reason === "finished") {
              opts.onFinished?.();
            }
            opts.onSettled?.(reason);
          }
        : null;

    if (!itemId) {
      invokeSettlementSafely(settlementCallback, "error");
      return false;
    }

    // Increment requestId and detach previous owner/callback BEFORE invoking the
    // previous callback so synchronous re-entry inside onSettled("preempted") wins cleanly.
    const requestId = ++this.activeRequestId;
    const prevCallback = this.activeSettlementCallback;
    this.activeSettlementCallback = null;
    this.activeOwnerToken = null;
    this.stopPreview();
    this.disposeCurrentPlayer();

    invokeSettlementSafely(prevCallback, "preempted");

    if (requestId !== this.activeRequestId) {
      invokeSettlementSafely(settlementCallback, "preempted");
      return false;
    }

    this.activeOwnerToken = opts.ownerToken ?? null;
    this.activeSettlementCallback = settlementCallback;
    this.currentPlaybackRate = playbackRate;
    this.appliedPlaybackRate = 1.0;
    this.setState({ activeItemId: itemId, status: "loading", errorItemId: null });

    try {
      await this.ensureConfigured();
      if (requestId !== this.activeRequestId) {
        return false;
      }

      triggerSelectionHaptic();

      let sourceUri = await resolveAudioSourceUri(this.cacheDir, itemId, remoteAudioUrl);
      if (requestId !== this.activeRequestId) {
        return false;
      }

      if (!sourceUri && fallbackAudioUrl && fallbackAudioUrl !== remoteAudioUrl) {
        sourceUri = await resolveAudioSourceUri(this.cacheDir, `${itemId}_alt`, fallbackAudioUrl);
        if (requestId !== this.activeRequestId) {
          return false;
        }
      }

      if (!sourceUri) {
        this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
        this.settleActiveRequest("error");
        return false;
      }

      // The learner may have changed the speed while the source was loading.
      const startRate = this.currentPlaybackRate;
      const created = await createAndStartManagedPlayer(sourceUri, startRate, {
        isCurrent: () => requestId === this.activeRequestId,
        onFinished: () => {
          this.disposeCurrentPlayer();
          this.setState(IDLE_SNAPSHOT);
          this.settleActiveRequest("finished");
        },
        onError: () => {
          this.disposeCurrentPlayer();
          this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
          this.settleActiveRequest("error");
        },
      });

      if (!created) {
        if (requestId === this.activeRequestId) {
          this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
          this.settleActiveRequest("error");
        }
        return false;
      }

      if (requestId !== this.activeRequestId) {
        disposeCreatedPlayer(created);
        return false;
      }

      this.appliedPlaybackRate = startRate;
      this.currentPlayer = created.managed;
      this.playerSubscription = created.subscription;
      this.setState({ activeItemId: itemId, status: "playing", errorItemId: null });
      if (requestId === this.activeRequestId && this.currentPlaybackRate !== startRate) {
        this.setPlaybackRate(this.currentPlaybackRate);
      }
      return true;
    } catch (error) {
      console.warn(`Failed to play audio for '${itemId}':`, error);
      if (requestId !== this.activeRequestId) {
        return false;
      }
      this.disposeCurrentPlayer();
      this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
      this.settleActiveRequest("error");
      return false;
    }
  }
}

export const suraytAudio = new SuraytAudioManager();
