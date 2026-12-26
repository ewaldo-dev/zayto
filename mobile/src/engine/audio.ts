import type { EventSubscription } from "expo";
import {
  type AudioPlayer,
  type AudioStatus,
  createAudioPlayer,
  setAudioModeAsync,
} from "expo-audio";
import Constants from "expo-constants";
import { File, Directory, Paths } from "expo-file-system";
import { triggerSelectionHaptic } from "../core/utils/hapticsUtils";
import { Platform } from "react-native";
import { extractAudioFilename, resolveBundledAudioUri } from "./offlineAudioResolver";

const ALLOWED_REMOTE_AUDIO_HOSTS = new Set(["textbook.surayt.com"]);
const SAFE_CACHE_KEY_RE = /^[A-Za-z0-9_-]{1,128}$/;
const SAFE_DEV_HOST_RE = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,126}[A-Za-z0-9])?$/;
const DEV_AUDIO_PORT = 8765;
const DEV_AUDIO_TIMEOUT_MS = 1500;
const REMOTE_AUDIO_TIMEOUT_MS = 4000;

/**
 * Validates that a remote audio URL uses HTTPS and points to an allowlisted host.
 */
export function isAllowedRemoteAudioUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_REMOTE_AUDIO_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Allows remote textbook.surayt.com audio fallback strictly in development builds
 * (Expo Go and local dev). Production builds only play locally bundled audio.
 */
export function isRemoteAudioFallbackAllowed(
  isDev: boolean = typeof __DEV__ !== "undefined" && __DEV__
): boolean {
  return isDev;
}

/**
 * Checks whether the optional local dev audio server (`npm run dev:audio`) is explicitly
 * enabled via `EXPO_PUBLIC_DEV_AUDIO`. Defaults to false so dev runs incur no LAN timeout.
 */
export function isDevLocalAudioEnabled(
  rawFlag: string | undefined = process.env.EXPO_PUBLIC_DEV_AUDIO
): boolean {
  if (!rawFlag) return false;
  const norm = rawFlag.trim().toLowerCase();
  return norm === "1" || norm === "true" || norm === "yes";
}

/**
 * Builds a LAN URL for the optional local dev audio server (`npm run dev:audio`)
 * serving `scraper/audio_cache/`. Strictly disabled in production builds and when
 * `EXPO_PUBLIC_DEV_AUDIO` is not enabled.
 */
export function resolveDevLocalAudioUrl(
  remoteAudioUrl?: string | null,
  hostUri: string | null | undefined = Constants.expoConfig?.hostUri,
  isDev: boolean = typeof __DEV__ !== "undefined" && __DEV__,
  devAudioEnabled: boolean = isDevLocalAudioEnabled()
): string | null {
  if (!isDev || !devAudioEnabled || !remoteAudioUrl || !isAllowedRemoteAudioUrl(remoteAudioUrl)) {
    return null;
  }
  const filename = extractAudioFilename(remoteAudioUrl);
  if (!filename) {
    return null;
  }
  const stem = filename.replace(/\.mp3$/i, "");
  if (!sanitizeCacheKey(stem)) {
    return null;
  }
  const rawHost = (hostUri ?? "").trim().split("/")[0]?.split(":")[0]?.trim() ?? "";
  if (!SAFE_DEV_HOST_RE.test(rawHost) || rawHost.includes("..")) {
    return null;
  }
  return `http://${rawHost}:${DEV_AUDIO_PORT}/${stem}.mp3`;
}

/**
 * Validates a cache filename stem, rejecting path separators, traversal, and control chars.
 */
export function sanitizeCacheKey(rawKey: string): string | null {
  const trimmed = (rawKey || "").trim();
  if (!SAFE_CACHE_KEY_RE.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Derives a deterministic, URL-scoped cache key so on-disk cached MP3 files never collide
 * across UI slots or serve stale audio when an item's audioUrl changes.
 */
export function resolveAudioCacheKey(
  cacheKey: string,
  remoteAudioUrl?: string | null
): string | null {
  const filename = extractAudioFilename(remoteAudioUrl);
  if (filename) {
    const stem = filename.replace(/\.mp3$/i, "");
    const safeUrlStem = sanitizeCacheKey(`url_${stem}`);
    if (safeUrlStem) {
      return safeUrlStem;
    }
  }
  return sanitizeCacheKey(cacheKey);
}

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

type ManagedAudioPlayer =
  { kind: "native"; player: AudioPlayer } | { kind: "web"; audio: HTMLAudioElement };

type AudioStateListener = () => void;

const IDLE_SNAPSHOT: AudioPlaybackSnapshot = {
  activeItemId: null,
  status: "idle",
  errorItemId: null,
};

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
  private state: AudioPlaybackSnapshot = IDLE_SNAPSHOT;
  private listeners = new Set<AudioStateListener>();

  public getPlaybackState = (): AudioPlaybackSnapshot => {
    return this.state;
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
      this.state.errorItemId === next.errorItemId
    ) {
      return;
    }
    this.state = next;
    for (const listener of this.listeners) {
      listener();
    }
  }

  private settleActiveRequest(reason: AudioSettlementReason): void {
    const callback = this.activeSettlementCallback;
    this.activeSettlementCallback = null;
    this.activeOwnerToken = null;
    if (!callback) return;
    try {
      callback(reason);
    } catch (error) {
      console.warn(`Audio settlement callback threw for reason '${reason}':`, error);
    }
  }

  private disposeManagedPlayer(managed: ManagedAudioPlayer): void {
    try {
      if (managed.kind === "native") {
        managed.player.pause();
        managed.player.remove();
      } else {
        managed.audio.onended = null;
        managed.audio.onerror = null;
        managed.audio.pause();
      }
    } catch {
      // Ignore cleanup errors on already-disposed players.
    }
  }

  private disposeCurrentPlayer(): void {
    if (this.playerSubscription) {
      const sub = this.playerSubscription;
      this.playerSubscription = null;
      try {
        sub.remove();
      } catch {
        // Ignore listener cleanup errors.
      }
    }

    if (this.currentPlayer) {
      const managed = this.currentPlayer;
      this.currentPlayer = null;
      this.disposeManagedPlayer(managed);
    }
  }

  private disposePreviewPlayer(): void {
    if (this.previewSubscription) {
      const sub = this.previewSubscription;
      this.previewSubscription = null;
      try {
        sub.remove();
      } catch {
        // Ignore listener cleanup errors.
      }
    }

    if (this.previewPlayer) {
      const managed = this.previewPlayer;
      this.previewPlayer = null;
      this.disposeManagedPlayer(managed);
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

      let sourceUri = await this.resolveSourceUri(itemId, remoteAudioUrl);
      if (requestId !== this.previewRequestId) return false;
      if (!sourceUri && fallbackAudioUrl && fallbackAudioUrl !== remoteAudioUrl) {
        sourceUri = await this.resolveSourceUri(`${itemId}_alt`, fallbackAudioUrl);
        if (requestId !== this.previewRequestId) return false;
      }
      if (!sourceUri) return false;

      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && window.Audio) {
          const webAudio = new window.Audio();
          webAudio.src = sourceUri;
          webAudio.playbackRate = playbackRate;
          webAudio.onended = () => {
            if (requestId === this.previewRequestId) {
              this.previewPlayer = null;
            }
          };
          webAudio.onerror = () => {
            if (requestId === this.previewRequestId) {
              this.previewPlayer = null;
            }
          };
          await webAudio.play();
          if (requestId !== this.previewRequestId) {
            try {
              webAudio.onended = null;
              webAudio.onerror = null;
              webAudio.pause();
            } catch {}
            return false;
          }
          this.previewPlayer = { kind: "web", audio: webAudio };
          return true;
        }
        return false;
      }

      const player = createAudioPlayer(sourceUri);
      if (requestId !== this.previewRequestId) {
        try {
          player.remove();
        } catch {}
        return false;
      }
      this.previewSubscription = player.addListener(
        "playbackStatusUpdate",
        (status: AudioStatus) => {
          if (requestId !== this.previewRequestId) return;
          if (
            status.didJustFinish ||
            Boolean(status.error) ||
            status.playbackState === "failed" ||
            Boolean(status.mediaServicesDidReset)
          ) {
            this.disposePreviewPlayer();
          }
        }
      );
      if (playbackRate !== 1.0) {
        player.setPlaybackRate(playbackRate);
      }
      player.play();
      this.previewPlayer = { kind: "native", player };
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
    if (prevCallback) {
      try {
        prevCallback("stopped");
      } catch (error) {
        console.warn("Audio settlement callback threw for reason 'stopped':", error);
      }
    }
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
   * When paused, the stored rate is applied inside resume().
   */
  public setPlaybackRate(rate: number): void {
    this.currentPlaybackRate = rate;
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
          try {
            managed.audio.onended = null;
            managed.audio.onerror = null;
            managed.audio.pause();
          } catch {}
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

      try {
        this.cacheDir = new Directory(Paths.cache, "surayt_audio_cache");
        if (!this.cacheDir.exists) {
          this.cacheDir.create({ idempotent: true });
        }
      } catch (err) {
        console.warn("Failed to create audio cache directory:", err);
      }
    }
    this.isConfigured = true;
  }

  private async downloadWithTimeout(
    url: string,
    destination: File,
    timeoutMs: number
  ): Promise<File | null> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let timedOut = false;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(new Error("Audio download timeout"));
        }, timeoutMs);
      });
      const downloadPromise = File.downloadFileAsync(url, destination, { idempotent: true }).then(
        (downloaded) => {
          if (timedOut) {
            try {
              if (downloaded.exists) {
                downloaded.delete();
              }
            } catch {}
            return null;
          }
          return downloaded;
        }
      );
      const downloaded = await Promise.race([downloadPromise, timeoutPromise]);
      if (!downloaded) {
        return null;
      }
      const newSize = downloaded.exists ? (downloaded.info().size ?? 0) : 0;
      if (newSize > 1024) {
        return downloaded;
      }
      if (downloaded.exists) {
        downloaded.delete();
      }
      return null;
    } catch {
      try {
        if (destination.exists) {
          destination.delete();
        }
      } catch {}
      return null;
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
  }

  /**
   * Resolves a playable URI from bundled native app assets (Android APK/AAB or iOS .app),
   * local offline cache, optional local dev server (`npm run dev:audio`), or remote URL.
   */
  private async resolveSourceUri(
    cacheKey: string,
    remoteAudioUrl?: string | null
  ): Promise<string | null> {
    if (!remoteAudioUrl) {
      return null;
    }

    // 1. Prefer bundled native app asset (Android APK/AAB or iOS .app) for instant offline playback
    let iosBundleUri: string | null = null;
    if (Platform.OS === "ios") {
      try {
        iosBundleUri = Paths.bundle?.uri ?? null;
      } catch {
        iosBundleUri = null;
      }
    }
    const bundledUri = resolveBundledAudioUri(remoteAudioUrl, Platform.OS, undefined, iosBundleUri);
    if (bundledUri) {
      return bundledUri;
    }

    const devFallbackAllowed = isRemoteAudioFallbackAllowed();
    const remoteAllowed = devFallbackAllowed && isAllowedRemoteAudioUrl(remoteAudioUrl);
    const devLocalUrl = resolveDevLocalAudioUrl(remoteAudioUrl, undefined, devFallbackAllowed);

    // 2. Fallback on mobile: use local offline cache via Expo FileSystem File API
    if (Platform.OS !== "web" && this.cacheDir) {
      const safeKey = resolveAudioCacheKey(cacheKey, remoteAudioUrl);
      if (!safeKey) {
        return remoteAllowed ? remoteAudioUrl : null;
      }
      const cachedFile = new File(this.cacheDir, `${safeKey}.mp3`);
      const cachedSize = cachedFile.exists ? (cachedFile.info().size ?? 0) : 0;
      if (cachedFile.exists && cachedSize > 1024) {
        return cachedFile.uri;
      }
      const candidates: { url: string; timeoutMs: number }[] = [];
      if (devLocalUrl) {
        candidates.push({ url: devLocalUrl, timeoutMs: DEV_AUDIO_TIMEOUT_MS });
      }
      if (remoteAllowed) {
        candidates.push({ url: remoteAudioUrl, timeoutMs: REMOTE_AUDIO_TIMEOUT_MS });
      }
      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        const tempFile = new File(this.cacheDir, `${safeKey}.${i}.${Date.now()}.tmp`);
        const downloaded = await this.downloadWithTimeout(
          candidate.url,
          tempFile,
          candidate.timeoutMs
        );
        if (downloaded) {
          try {
            if (cachedFile.exists) {
              cachedFile.delete();
            }
            downloaded.move(cachedFile);
            return cachedFile.uri;
          } catch {
            return downloaded.uri;
          }
        }
      }
      return remoteAllowed ? remoteAudioUrl : null;
    }

    // 3. On web: stream directly from the allowlisted HTTPS remote URL
    return remoteAllowed ? remoteAudioUrl : null;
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
      try {
        settlementCallback?.("error");
      } catch (error) {
        console.warn("Audio settlement callback threw for empty itemId:", error);
      }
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

    if (prevCallback) {
      try {
        prevCallback("preempted");
      } catch (error) {
        console.warn("Audio settlement callback threw for reason 'preempted':", error);
      }
    }

    if (requestId !== this.activeRequestId) {
      try {
        settlementCallback?.("preempted");
      } catch (error) {
        console.warn("Audio settlement callback threw for aborted request:", error);
      }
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

      let sourceUri = await this.resolveSourceUri(itemId, remoteAudioUrl);
      if (requestId !== this.activeRequestId) {
        return false;
      }

      if (!sourceUri && fallbackAudioUrl && fallbackAudioUrl !== remoteAudioUrl) {
        sourceUri = await this.resolveSourceUri(`${itemId}_alt`, fallbackAudioUrl);
        if (requestId !== this.activeRequestId) {
          return false;
        }
      }

      if (!sourceUri) {
        this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
        this.settleActiveRequest("error");
        return false;
      }

      // Web: HTML5 Audio fallback
      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && window.Audio) {
          try {
            const webAudio = new window.Audio();
            webAudio.src = sourceUri;
            webAudio.playbackRate = playbackRate;
            webAudio.onended = () => {
              if (requestId === this.activeRequestId) {
                this.disposeCurrentPlayer();
                this.setState(IDLE_SNAPSHOT);
                this.settleActiveRequest("finished");
              }
            };
            webAudio.onerror = () => {
              if (requestId === this.activeRequestId) {
                this.disposeCurrentPlayer();
                this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
                this.settleActiveRequest("error");
              }
            };
            await webAudio.play();
            if (requestId !== this.activeRequestId) {
              try {
                webAudio.onended = null;
                webAudio.onerror = null;
                webAudio.pause();
              } catch {}
              return false;
            }
            this.currentPlayer = { kind: "web", audio: webAudio };
            this.setState({ activeItemId: itemId, status: "playing", errorItemId: null });
            return true;
          } catch {
            if (requestId === this.activeRequestId) {
              this.disposeCurrentPlayer();
              this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
              this.settleActiveRequest("error");
            }
            return false;
          }
        }
        this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
        this.settleActiveRequest("error");
        return false;
      }

      // Native (iOS & Android via expo-audio in SDK 58)
      const player = createAudioPlayer(sourceUri);
      if (requestId !== this.activeRequestId) {
        try {
          player.remove();
        } catch {}
        return false;
      }

      this.playerSubscription = player.addListener(
        "playbackStatusUpdate",
        (status: AudioStatus) => {
          if (requestId !== this.activeRequestId) return;
          if (
            Boolean(status.error) ||
            status.playbackState === "failed" ||
            Boolean(status.mediaServicesDidReset)
          ) {
            this.disposeCurrentPlayer();
            this.setState({ activeItemId: null, status: "error", errorItemId: itemId });
            this.settleActiveRequest("error");
            return;
          }
          if (status.didJustFinish) {
            this.disposeCurrentPlayer();
            this.setState(IDLE_SNAPSHOT);
            this.settleActiveRequest("finished");
          }
        }
      );

      if (playbackRate !== 1.0) {
        player.setPlaybackRate(playbackRate);
        this.appliedPlaybackRate = playbackRate;
      }
      player.play();
      this.currentPlayer = { kind: "native", player };
      this.setState({ activeItemId: itemId, status: "playing", errorItemId: null });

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
